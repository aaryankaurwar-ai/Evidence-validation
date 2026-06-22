import secrets
import logging
from datetime import datetime, timezone, timedelta
from flask import Blueprint, request, jsonify, redirect, current_app
from flask_jwt_extended import (
    create_access_token, create_refresh_token,
    jwt_required, get_jwt_identity
)
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
import msal
import requests as http_requests

from app import db, limiter
from app.models.user import User
from app.models.invitation import Invitation

auth_bp = Blueprint('auth', __name__)
logger = logging.getLogger(__name__)


def _get_msal_app():
    return msal.ConfidentialClientApplication(
        client_id=current_app.config['MICROSOFT_CLIENT_ID'],
        client_credential=current_app.config['MICROSOFT_CLIENT_SECRET'],
        authority=current_app.config['MICROSOFT_AUTHORITY'],
    )


@auth_bp.route('/microsoft/login', methods=['POST', 'GET'])
@limiter.limit("10 per minute")
def microsoft_login():
    msal_app = _get_msal_app()
    state = secrets.token_urlsafe(16)
    auth_url = msal_app.get_authorization_request_url(
        scopes=current_app.config['MICROSOFT_SCOPE'],
        state=state,
        redirect_uri=current_app.config['MICROSOFT_REDIRECT_URI'],
    )
    return jsonify({'auth_url': auth_url, 'state': state})


@auth_bp.route('/microsoft/callback', methods=['GET'])
@limiter.limit("10 per minute")
def microsoft_callback():
    code = request.args.get('code')
    error = request.args.get('error')
    frontend_url = current_app.config['FRONTEND_URL']

    if error:
        logger.error(f"Microsoft OAuth error: {error}")
        return redirect(f"{frontend_url}/login?error=oauth_error")

    if not code:
        return redirect(f"{frontend_url}/login?error=no_code")

    msal_app = _get_msal_app()
    result = msal_app.acquire_token_by_authorization_code(
        code=code,
        scopes=current_app.config['MICROSOFT_SCOPE'],
        redirect_uri=current_app.config['MICROSOFT_REDIRECT_URI'],
    )

    if 'error' in result:
        logger.error(f"MSAL token error: {result}")
        return redirect(f"{frontend_url}/login?error=token_error")

    access_token = result.get('access_token')
    graph_resp = http_requests.get(
        'https://graph.microsoft.com/v1.0/me',
        headers={'Authorization': f'Bearer {access_token}'},
        timeout=10,
    )

    if graph_resp.status_code != 200:
        return redirect(f"{frontend_url}/login?error=graph_error")

    profile = graph_resp.json()
    email = (profile.get('mail') or profile.get('userPrincipalName', '')).lower().strip()
    name = profile.get('displayName', '')

    user = User.query.filter_by(email=email).first()

    if not user or not user.is_active:
        return redirect(f"{frontend_url}/login?error=no_access")

    user.last_login = datetime.now(timezone.utc)
    if not user.name and name:
        user.name = name
    db.session.commit()

    jwt_access = create_access_token(identity=user.id)
    jwt_refresh = create_refresh_token(identity=user.id)

    redirect_path = '/admin/sessions' if user.role == 'admin' else '/dashboard'
    return redirect(
        f"{frontend_url}/login-callback?"
        f"access_token={jwt_access}&refresh_token={jwt_refresh}&role={user.role}"
        f"&redirect={redirect_path}"
    )


@auth_bp.route('/refresh', methods=['POST'])
@jwt_required(refresh=True)
def refresh():
    identity = get_jwt_identity()
    access_token = create_access_token(identity=identity)
    return jsonify({'access_token': access_token})


@auth_bp.route('/me', methods=['GET'])
@jwt_required()
def me():
    identity = get_jwt_identity()
    user = User.query.get(identity)
    if not user:
        return jsonify({'error': 'User not found'}), 404
    return jsonify({'user': user.to_dict()})


@auth_bp.route('/accept-invitation', methods=['POST'])
@limiter.limit("5 per minute")
def accept_invitation():
    data = request.get_json()
    token = data.get('token', '').strip()
    name = data.get('name', '').strip()

    if not token or not name:
        return jsonify({'error': 'Token and name are required'}), 400

    invitation = Invitation.query.filter_by(token=token).first()
    if not invitation:
        return jsonify({'error': 'Invalid invitation token'}), 404

    if invitation.status == 'accepted':
        return jsonify({'error': 'Invitation already accepted'}), 400

    if invitation.is_expired() or invitation.status == 'expired':
        invitation.status = 'expired'
        db.session.commit()
        return jsonify({'error': 'Invitation has expired'}), 400

    existing_user = User.query.filter_by(email=invitation.email).first()
    if existing_user:
        existing_user.is_active = True
        existing_user.role = invitation.role
        if name:
            existing_user.name = name
        user = existing_user
    else:
        user = User(
            email=invitation.email,
            name=name,
            role=invitation.role,
            is_active=True,
            invited_by=invitation.invited_by,
        )
        db.session.add(user)

    invitation.status = 'accepted'
    db.session.commit()

    return jsonify({'message': 'Account activated successfully', 'email': invitation.email})


@auth_bp.route('/logout', methods=['POST'])
@jwt_required()
def logout():
    return jsonify({'message': 'Logged out successfully'})
