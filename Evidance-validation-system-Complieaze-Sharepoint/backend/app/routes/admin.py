import secrets
import logging
from datetime import datetime, timezone, timedelta
from flask import Blueprint, request, jsonify, current_app
from flask_jwt_extended import jwt_required, get_jwt_identity

from app import db
from app.models.user import User
from app.models.invitation import Invitation
from app.models.upload_session import UploadSession
from app.utils.decorators import admin_required, get_current_user
from app.services.email_service import send_invitation_email

admin_bp = Blueprint('admin', __name__)
logger = logging.getLogger(__name__)


@admin_bp.route('/users', methods=['GET'])
@admin_required()
def get_users():
    page = request.args.get('page', 1, type=int)
    per_page = request.args.get('per_page', 20, type=int)
    search = request.args.get('search', '')
    role = request.args.get('role', '')
    status = request.args.get('status', '')

    query = User.query

    if search:
        query = query.filter(
            db.or_(
                User.email.ilike(f'%{search}%'),
                User.name.ilike(f'%{search}%')
            )
        )
    if role:
        query = query.filter_by(role=role)
    if status == 'active':
        query = query.filter_by(is_active=True)
    elif status == 'inactive':
        query = query.filter_by(is_active=False)

    pagination = query.order_by(User.created_at.desc()).paginate(
        page=page, per_page=per_page, error_out=False
    )

    return jsonify({
        'users': [u.to_dict(include_session_count=True) for u in pagination.items],
        'total': pagination.total,
        'pages': pagination.pages,
        'current_page': page,
        'per_page': per_page,
    })


@admin_bp.route('/users/invite', methods=['POST'])
@admin_required()
def invite_user():
    data = request.get_json()
    email = data.get('email', '').lower().strip()
    role = data.get('role', 'user')

    if not email:
        return jsonify({'error': 'Email is required'}), 400
    if role not in ['user', 'admin']:
        return jsonify({'error': 'Role must be user or admin'}), 400

    existing = User.query.filter_by(email=email).first()
    if existing and existing.is_active:
        return jsonify({'error': 'A user with this email already exists'}), 409

    pending = Invitation.query.filter_by(email=email, status='pending').first()
    if pending and not pending.is_expired():
        return jsonify({'error': 'An active invitation already exists for this email'}), 409

    current_user = get_current_user()
    token = secrets.token_urlsafe(32)
    invitation = Invitation(
        email=email,
        role=role,
        invited_by=current_user.id,
        token=token,
        expires_at=datetime.now(timezone.utc) + timedelta(days=7),
    )
    db.session.add(invitation)
    db.session.commit()

    frontend_url = current_app.config['FRONTEND_URL']
    email_sent = send_invitation_email(
        to_email=email,
        inviter_name=current_user.name or current_user.email,
        role=role,
        token=token,
        frontend_url=frontend_url,
    )

    return jsonify({
        'message': 'Invitation sent successfully' if email_sent else 'Invitation created but email failed to send',
        'invitation_id': invitation.id,
        'email_sent': email_sent,
    }), 201


@admin_bp.route('/users/<user_id>', methods=['PUT'])
@admin_required()
def update_user(user_id):
    current_user = get_current_user()
    user = User.query.get_or_404(user_id)

    if user.id == current_user.id and request.get_json().get('is_active') is False:
        return jsonify({'error': 'Cannot deactivate your own account'}), 400

    data = request.get_json()
    if 'name' in data:
        user.name = data['name'].strip()
    if 'role' in data and data['role'] in ['user', 'admin']:
        user.role = data['role']
    if 'is_active' in data:
        user.is_active = bool(data['is_active'])

    user.updated_at = datetime.now(timezone.utc)
    db.session.commit()
    return jsonify({'message': 'User updated', 'user': user.to_dict()})


@admin_bp.route('/users/<user_id>', methods=['DELETE'])
@admin_required()
def delete_user(user_id):
    current_user = get_current_user()
    user = User.query.get_or_404(user_id)

    if user.id == current_user.id:
        return jsonify({'error': 'Cannot deactivate your own account'}), 400

    user.is_active = False
    user.updated_at = datetime.now(timezone.utc)
    db.session.commit()
    return jsonify({'message': 'User deactivated'})


@admin_bp.route('/invitations', methods=['GET'])
@admin_required()
def get_invitations():
    invitations = Invitation.query.order_by(Invitation.created_at.desc()).all()

    # Mark expired ones
    now = datetime.now(timezone.utc)
    for inv in invitations:
        if inv.status == 'pending' and inv.expires_at.replace(tzinfo=timezone.utc) < now:
            inv.status = 'expired'
    db.session.commit()

    return jsonify({'invitations': [i.to_dict() for i in invitations]})


@admin_bp.route('/invitations/<invitation_id>', methods=['DELETE'])
@admin_required()
def delete_invitation(invitation_id):
    invitation = Invitation.query.get_or_404(invitation_id)
    db.session.delete(invitation)
    db.session.commit()
    return jsonify({'message': 'Invitation revoked'})


@admin_bp.route('/sessions', methods=['GET'])
@admin_required()
def get_all_sessions():
    page = request.args.get('page', 1, type=int)
    per_page = request.args.get('per_page', 20, type=int)
    status = request.args.get('status', '')
    user_id = request.args.get('user_id', '')
    date_from = request.args.get('date_from', '')
    date_to = request.args.get('date_to', '')
    search = request.args.get('search', '')

    query = UploadSession.query

    if status:
        query = query.filter_by(status=status)
    if user_id:
        query = query.filter_by(user_id=user_id)
    if date_from:
        try:
            query = query.filter(UploadSession.uploaded_at >= datetime.fromisoformat(date_from))
        except ValueError:
            pass
    if date_to:
        try:
            query = query.filter(UploadSession.uploaded_at <= datetime.fromisoformat(date_to))
        except ValueError:
            pass
    if search:
        query = query.filter(UploadSession.original_filename.ilike(f'%{search}%'))

    pagination = query.order_by(UploadSession.uploaded_at.desc()).paginate(
        page=page, per_page=per_page, error_out=False
    )

    return jsonify({
        'sessions': [s.to_dict(include_user=True) for s in pagination.items],
        'total': pagination.total,
        'pages': pagination.pages,
        'current_page': page,
    })


@admin_bp.route('/sessions/<session_id>', methods=['GET'])
@admin_required()
def get_session_detail(session_id):
    session = UploadSession.query.get_or_404(session_id)
    return jsonify({
        'session': session.to_dict(include_user=True),
        'rows': [r.to_dict() for r in session.rows.order_by('row_number')],
    })


@admin_bp.route('/stats', methods=['GET'])
@admin_required()
def get_stats():
    total_users = User.query.count()
    active_users = User.query.filter_by(is_active=True).count()
    total_sessions = UploadSession.query.count()
    completed_sessions = UploadSession.query.filter_by(status='completed').count()

    completed = UploadSession.query.filter_by(status='completed').all()
    total_rows = sum(s.total_rows for s in completed)
    total_matched = sum(s.matched_count for s in completed)
    match_rate = round((total_matched / total_rows * 100), 1) if total_rows > 0 else 0

    status_counts = db.session.query(
        UploadSession.status, db.func.count(UploadSession.id)
    ).group_by(UploadSession.status).all()

    return jsonify({
        'total_users': total_users,
        'active_users': active_users,
        'total_sessions': total_sessions,
        'completed_sessions': completed_sessions,
        'overall_match_rate': match_rate,
        'status_breakdown': {s: c for s, c in status_counts},
    })


@admin_bp.route('/users/all', methods=['GET'])
@admin_required()
def get_all_users_simple():
    users = User.query.filter_by(is_active=True).order_by(User.name).all()
    return jsonify({'users': [{'id': u.id, 'name': u.name, 'email': u.email} for u in users]})
