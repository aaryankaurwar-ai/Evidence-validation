import os
import uuid
import logging
import threading
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from flask import Blueprint, request, jsonify, current_app
from flask_jwt_extended import jwt_required, get_jwt_identity
from werkzeug.utils import secure_filename

from app import db
from app.models.upload_session import UploadSession
from app.models.rcm_row import RcmRow
from app.models.user import User
from app.services.excel_parser import parse_rcm_excel
from app.services.google_drive import check_link_accessibility
from app.utils.decorators import owns_session_or_admin, get_current_user

upload_bp = Blueprint('upload', __name__)
logger = logging.getLogger(__name__)

ALLOWED_EXTENSIONS = {'xlsx'}


def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS


def _parse_session(app, session_id, file_path):
    with app.app_context():
        session = UploadSession.query.get(session_id)
        if not session:
            return
        try:
            session.status = 'parsing'
            db.session.commit()

            rows_data = parse_rcm_excel(file_path)

            session.total_rows = len(rows_data)
            for rd in rows_data:
                row = RcmRow(
                    session_id=session_id,
                    row_number=rd['row_number'],
                    sr_no=rd.get('sr_no'),
                    process=rd.get('process'),
                    sub_process=rd.get('sub_process'),
                    risk_description=rd.get('risk_description'),
                    control_description=rd.get('control_description'),
                    sample_size=rd.get('sample_size'),
                    suggestive_test_performed=rd.get('suggestive_test_performed'),
                    evidence_link=rd.get('evidence_link'),
                    evidence_link_status=rd.get('evidence_link_status', 'unchecked'),
                )
                db.session.add(row)

            session.status = 'parsed'
            db.session.commit()

        except Exception as e:
            logger.error(f"Parsing failed for session {session_id}: {e}")
            session.status = 'failed'
            session.error_message = str(e)
            db.session.commit()


@upload_bp.route('/rcm', methods=['POST'])
@jwt_required()
def upload_rcm():
    if 'file' not in request.files:
        return jsonify({'error': 'No file provided'}), 400

    file = request.files['file']
    if file.filename == '':
        return jsonify({'error': 'No file selected'}), 400

    if not allowed_file(file.filename):
        return jsonify({'error': 'Only .xlsx files are allowed'}), 400

    audit_name = request.form.get('audit_name', '').strip()
    if not audit_name:
        return jsonify({'error': 'Audit name is required'}), 400

    user_id = get_jwt_identity()
    upload_folder = current_app.config['UPLOAD_FOLDER']
    user_folder = os.path.join(upload_folder, user_id)
    os.makedirs(user_folder, exist_ok=True)

    original_filename = secure_filename(file.filename)
    file_uuid = str(uuid.uuid4())
    stored_filename = f"{file_uuid}_{original_filename}"
    file_path = os.path.join(user_folder, stored_filename)

    file.save(file_path)

    session = UploadSession(
        user_id=user_id,
        audit_name=audit_name,
        filename=stored_filename,
        original_filename=original_filename,
        file_path=file_path,
        status='uploaded',
    )
    db.session.add(session)
    db.session.commit()

    app = current_app._get_current_object()
    t = threading.Thread(target=_parse_session, args=(app, session.id, file_path))
    t.daemon = True
    t.start()

    return jsonify({
        'session_id': session.id,
        'status': 'uploaded',
        'message': 'File uploaded, parsing started',
    }), 201


@upload_bp.route('/sessions', methods=['GET'])
@jwt_required()
def get_my_sessions():
    user_id = get_jwt_identity()
    page = request.args.get('page', 1, type=int)
    per_page = request.args.get('per_page', 20, type=int)

    pagination = UploadSession.query.filter_by(user_id=user_id)\
        .order_by(UploadSession.uploaded_at.desc())\
        .paginate(page=page, per_page=per_page, error_out=False)

    return jsonify({
        'sessions': [s.to_dict() for s in pagination.items],
        'total': pagination.total,
        'pages': pagination.pages,
        'current_page': page,
    })


@upload_bp.route('/sessions/<session_id>', methods=['GET'])
@owns_session_or_admin()
def get_session(session_id):
    session = UploadSession.query.get_or_404(session_id)
    return jsonify({
        'session': session.to_dict(include_user=True),
    })


@upload_bp.route('/sessions/<session_id>/rows', methods=['GET'])
@owns_session_or_admin()
def get_session_rows(session_id):
    page = request.args.get('page', 1, type=int)
    per_page = request.args.get('per_page', 100, type=int)
    link_status = request.args.get('link_status', '')
    validation_status = request.args.get('validation_status', '')

    query = RcmRow.query.filter_by(session_id=session_id)

    if link_status:
        query = query.filter_by(evidence_link_status=link_status)
    if validation_status:
        query = query.filter_by(validation_status=validation_status)

    pagination = query.order_by(RcmRow.row_number).paginate(
        page=page, per_page=per_page, error_out=False
    )

    return jsonify({
        'rows': [r.to_dict() for r in pagination.items],
        'total': pagination.total,
        'pages': pagination.pages,
        'current_page': page,
    })


def _check_single_link(row_id, url):
    result = check_link_accessibility(url)
    return row_id, result


def _do_link_check(app, session_id):
    with app.app_context():
        session = UploadSession.query.get(session_id)
        if not session:
            return

        session.status = 'link_checking'
        db.session.commit()

        rows = RcmRow.query.filter_by(session_id=session_id).all()

        with ThreadPoolExecutor(max_workers=5) as executor:
            futures = {}
            for row in rows:
                url = row.evidence_link
                if not url:
                    row.evidence_link_status = 'missing'
                    db.session.commit()
                    continue
                future = executor.submit(_check_single_link, row.id, url)
                futures[future] = row.id

            for future in as_completed(futures):
                try:
                    row_id, result = future.result()
                    row = RcmRow.query.get(row_id)
                    if row:
                        row.evidence_link_status = result['status']
                        db.session.commit()
                except Exception as e:
                    logger.error(f"Link check error: {e}")

        session.status = 'links_checked'
        db.session.commit()


@upload_bp.route('/sessions/<session_id>/check-links', methods=['POST'])
@owns_session_or_admin()
def check_links(session_id):
    session = UploadSession.query.get_or_404(session_id)

    app = current_app._get_current_object()
    t = threading.Thread(target=_do_link_check, args=(app, session_id))
    t.daemon = True
    t.start()

    return jsonify({'message': 'Link check started', 'total_rows': session.total_rows})


@upload_bp.route('/sessions/<session_id>/link-check-status', methods=['GET'])
@owns_session_or_admin()
def link_check_status(session_id):
    session = UploadSession.query.get_or_404(session_id)
    rows = RcmRow.query.filter_by(session_id=session_id).all()

    counts = {'accessible': 0, 'inaccessible': 0, 'missing': 0, 'unchecked': 0}
    for row in rows:
        status = row.evidence_link_status or 'unchecked'
        counts[status] = counts.get(status, 0) + 1

    total = len(rows)
    checked = total - counts['unchecked']
    progress = round((checked / total * 100)) if total > 0 else 0

    return jsonify({
        'session_status': session.status,
        'total': total,
        'checked': checked,
        'accessible': counts['accessible'],
        'inaccessible': counts['inaccessible'],
        'missing': counts['missing'],
        'unchecked': counts['unchecked'],
        'progress_percent': progress,
    })


@upload_bp.route('/rows/<row_id>', methods=['PUT'])
@jwt_required()
def update_row(row_id):
    row = RcmRow.query.get_or_404(row_id)

    # Verify ownership
    user_id = get_jwt_identity()
    user = User.query.get(user_id)
    session = UploadSession.query.get(row.session_id)
    if user.role != 'admin' and session.user_id != user_id:
        return jsonify({'error': 'Access denied'}), 403

    data = request.get_json()
    edited_link = data.get('edited_evidence_link', '').strip()

    if edited_link and 'drive.google.com' not in edited_link and 'docs.google.com' not in edited_link:
        return jsonify({'error': 'Must be a valid Google Drive or Google Docs URL'}), 400

    row.edited_evidence_link = edited_link or None
    row.edited_link_status = None
    row.validation_status = 'pending'
    row.updated_at = datetime.now(timezone.utc)
    db.session.commit()

    return jsonify({'message': 'Row updated', 'row': row.to_dict()})


@upload_bp.route('/rows/<row_id>/recheck-link', methods=['POST'])
@jwt_required()
def recheck_link(row_id):
    row = RcmRow.query.get_or_404(row_id)

    user_id = get_jwt_identity()
    user = User.query.get(user_id)
    session = UploadSession.query.get(row.session_id)
    if user.role != 'admin' and session.user_id != user_id:
        return jsonify({'error': 'Access denied'}), 403

    url = row.edited_evidence_link or row.evidence_link
    if not url:
        return jsonify({'error': 'No link to check'}), 400

    result = check_link_accessibility(url)

    if row.edited_evidence_link:
        row.edited_link_status = result['status']
    else:
        row.evidence_link_status = result['status']

    row.updated_at = datetime.now(timezone.utc)
    db.session.commit()

    return jsonify({
        'status': result['status'],
        'error': result.get('error'),
        'row': row.to_dict(),
    })


@upload_bp.route('/sessions/<session_id>/parse-status', methods=['GET'])
@owns_session_or_admin()
def parse_status(session_id):
    session = UploadSession.query.get_or_404(session_id)
    rows_with_links = RcmRow.query.filter(
        RcmRow.session_id == session_id,
        RcmRow.evidence_link.isnot(None)
    ).count()
    rows_missing_links = RcmRow.query.filter(
        RcmRow.session_id == session_id,
        RcmRow.evidence_link.is_(None)
    ).count()

    return jsonify({
        'status': session.status,
        'total_rows': session.total_rows,
        'rows_with_links': rows_with_links,
        'rows_missing_links': rows_missing_links,
        'error_message': session.error_message,
    })
