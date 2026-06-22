from functools import wraps
from flask import jsonify
from flask_jwt_extended import verify_jwt_in_request, get_jwt_identity
from app.models.user import User
from app.models.upload_session import UploadSession


def admin_required():
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            verify_jwt_in_request()
            identity = get_jwt_identity()
            user = User.query.get(identity)
            if not user or user.role != 'admin':
                return jsonify({'error': 'Admin access required'}), 403
            return fn(*args, **kwargs)
        return wrapper
    return decorator


def owns_session_or_admin():
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            verify_jwt_in_request()
            identity = get_jwt_identity()
            user = User.query.get(identity)
            if not user:
                return jsonify({'error': 'User not found'}), 404

            session_id = kwargs.get('session_id')
            if session_id:
                session = UploadSession.query.get(session_id)
                if not session:
                    return jsonify({'error': 'Session not found'}), 404
                if user.role != 'admin' and session.user_id != user.id:
                    return jsonify({'error': 'Access denied'}), 403

            return fn(*args, **kwargs)
        return wrapper
    return decorator


def get_current_user():
    identity = get_jwt_identity()
    return User.query.get(identity)
