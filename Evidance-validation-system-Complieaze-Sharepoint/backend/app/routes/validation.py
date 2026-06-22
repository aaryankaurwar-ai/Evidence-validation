import logging
import threading
from datetime import datetime, timezone
from flask import Blueprint, request, jsonify, current_app
from flask_jwt_extended import jwt_required, get_jwt_identity

from app import db
from app.models.upload_session import UploadSession
from app.models.rcm_row import RcmRow
from app.models.validation_result import ValidationResult
from app.models.user import User
from app.services.google_drive import extract_document_content
from app.services.ai_validator import validate_row
from app.utils.decorators import owns_session_or_admin

validation_bp = Blueprint('validation', __name__)
logger = logging.getLogger(__name__)


def _run_validation(app, session_id):
    with app.app_context():
        session = UploadSession.query.get(session_id)
        if not session:
            return

        session.status = 'validating'
        db.session.commit()

        rows = RcmRow.query.filter_by(session_id=session_id).order_by(RcmRow.row_number).all()

        matched = partial = mismatched = skipped = errors = 0

        for row in rows:
            try:
                effective_link = row.effective_link()

                if not effective_link:
                    row.validation_status = 'skipped'
                    skipped += 1
                    session.processed_rows += 1
                    session.skipped_count = skipped
                    db.session.commit()
                    continue

                if not row.suggestive_test_performed:
                    row.validation_status = 'skipped'
                    skipped += 1
                    session.processed_rows += 1
                    session.skipped_count = skipped
                    db.session.commit()
                    continue

                evidence_content = extract_document_content(effective_link)

                ai_result = validate_row(
                    suggestive_test_performed=row.suggestive_test_performed,
                    evidence_content=evidence_content,
                    control_description=row.control_description,
                )

                if not ai_result.get('success'):
                    row.validation_status = 'error'
                    errors += 1
                    session.processed_rows += 1
                    db.session.commit()
                    continue

                match_status = ai_result['match_status']
                row.validation_status = match_status
                row.validation_score = ai_result['match_score']
                row.validation_reasoning = ai_result['reasoning']
                row.key_findings = ai_result['key_findings']
                row.matched_elements = ai_result['matched_elements']
                row.missing_elements = ai_result['missing_elements']
                row.extra_elements = ai_result['extra_elements']
                row.updated_at = datetime.now(timezone.utc)

                vr = ValidationResult(
                    session_id=session_id,
                    rcm_row_id=row.id,
                    effective_link_used=effective_link,
                    evidence_content_extracted=evidence_content[:10000] if evidence_content else None,
                    ai_prompt_sent=ai_result.get('ai_prompt_sent', '')[:5000],
                    ai_response_raw=ai_result.get('ai_response_raw', '')[:5000],
                    match_status=match_status,
                    match_score=ai_result['match_score'],
                    reasoning=ai_result['reasoning'],
                    key_findings=ai_result['key_findings'],
                    matched_elements=ai_result['matched_elements'],
                    missing_elements=ai_result['missing_elements'],
                    extra_elements=ai_result['extra_elements'],
                )
                db.session.add(vr)

                if match_status == 'matched':
                    matched += 1
                elif match_status == 'partial_match':
                    partial += 1
                elif match_status == 'mismatched':
                    mismatched += 1

                session.processed_rows += 1
                session.matched_count = matched
                session.partial_match_count = partial
                session.mismatched_count = mismatched
                session.skipped_count = skipped
                db.session.commit()

            except Exception as e:
                logger.error(f"Validation error for row {row.id}: {e}")
                row.validation_status = 'error'
                errors += 1
                session.processed_rows += 1
                db.session.commit()

        session.status = 'completed'
        session.completed_at = datetime.now(timezone.utc)
        db.session.commit()
        logger.info(f"Validation completed for session {session_id}: "
                    f"matched={matched}, partial={partial}, mismatched={mismatched}, skipped={skipped}")


@validation_bp.route('/sessions/<session_id>/start', methods=['POST'])
@owns_session_or_admin()
def start_validation(session_id):
    session = UploadSession.query.get_or_404(session_id)

    if session.status == 'validating':
        return jsonify({'error': 'Validation already in progress'}), 409

    if session.status == 'completed':
        return jsonify({'error': 'Validation already completed'}), 409

    accessible_count = RcmRow.query.filter(
        RcmRow.session_id == session_id,
        db.or_(
            RcmRow.evidence_link_status == 'accessible',
            RcmRow.edited_link_status == 'accessible'
        )
    ).count()

    if accessible_count == 0:
        return jsonify({'error': 'No accessible links found. Please check links first.'}), 400

    # Reset counters
    session.processed_rows = 0
    session.matched_count = 0
    session.partial_match_count = 0
    session.mismatched_count = 0
    session.skipped_count = 0
    db.session.commit()

    app = current_app._get_current_object()
    t = threading.Thread(target=_run_validation, args=(app, session_id))
    t.daemon = True
    t.start()

    return jsonify({'message': 'Validation started', 'session_id': session_id})


@validation_bp.route('/sessions/<session_id>/status', methods=['GET'])
@owns_session_or_admin()
def validation_status(session_id):
    session = UploadSession.query.get_or_404(session_id)

    error_count = RcmRow.query.filter_by(
        session_id=session_id, validation_status='error'
    ).count()

    current_row = RcmRow.query.filter_by(session_id=session_id).filter(
        RcmRow.validation_status != 'pending'
    ).order_by(RcmRow.updated_at.desc()).first()

    total = session.total_rows or 1
    progress = round((session.processed_rows / total) * 100) if total > 0 else 0

    return jsonify({
        'session_status': session.status,
        'total_rows': session.total_rows,
        'validated': session.processed_rows,
        'matched': session.matched_count,
        'partial_match': session.partial_match_count,
        'mismatched': session.mismatched_count,
        'skipped': session.skipped_count,
        'error': error_count,
        'progress_percent': progress,
        'current_row_number': current_row.row_number if current_row else None,
    })


@validation_bp.route('/sessions/<session_id>/results', methods=['GET'])
@owns_session_or_admin()
def get_results(session_id):
    page = request.args.get('page', 1, type=int)
    per_page = request.args.get('per_page', 100, type=int)
    status_filter = request.args.get('status', '')

    query = RcmRow.query.filter_by(session_id=session_id)
    if status_filter and status_filter != 'all':
        query = query.filter_by(validation_status=status_filter)

    pagination = query.order_by(RcmRow.row_number).paginate(
        page=page, per_page=per_page, error_out=False
    )

    return jsonify({
        'rows': [r.to_dict() for r in pagination.items],
        'total': pagination.total,
        'pages': pagination.pages,
        'current_page': page,
    })
