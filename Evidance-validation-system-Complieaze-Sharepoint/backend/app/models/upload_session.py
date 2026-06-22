import uuid
from datetime import datetime, timezone
from app import db


class UploadSession(db.Model):
    __tablename__ = 'upload_sessions'

    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = db.Column(db.String(36), db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False)
    audit_name = db.Column(db.String(200), nullable=True)
    filename = db.Column(db.String(500), nullable=False)
    original_filename = db.Column(db.String(500), nullable=False)
    file_path = db.Column(db.String(1000))
    status = db.Column(db.String(50), default='uploaded')
    total_rows = db.Column(db.Integer, default=0)
    processed_rows = db.Column(db.Integer, default=0)
    matched_count = db.Column(db.Integer, default=0)
    partial_match_count = db.Column(db.Integer, default=0)
    mismatched_count = db.Column(db.Integer, default=0)
    skipped_count = db.Column(db.Integer, default=0)
    error_message = db.Column(db.Text)
    uploaded_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    completed_at = db.Column(db.DateTime)

    rows = db.relationship('RcmRow', backref='session', lazy='dynamic',
                            cascade='all, delete-orphan',
                            foreign_keys='RcmRow.session_id')

    def to_dict(self, include_user=False):
        data = {
            'id': self.id,
            'user_id': self.user_id,
            'audit_name': self.audit_name,
            'filename': self.filename,
            'original_filename': self.original_filename,
            'status': self.status,
            'total_rows': self.total_rows,
            'processed_rows': self.processed_rows,
            'matched_count': self.matched_count,
            'partial_match_count': self.partial_match_count,
            'mismatched_count': self.mismatched_count,
            'skipped_count': self.skipped_count,
            'error_message': self.error_message,
            'uploaded_at': self.uploaded_at.isoformat() if self.uploaded_at else None,
            'completed_at': self.completed_at.isoformat() if self.completed_at else None,
        }
        if include_user and self.user:
            data['user'] = {'id': self.user.id, 'name': self.user.name, 'email': self.user.email}
        return data

    def __repr__(self):
        return f'<UploadSession {self.id}>'
