import uuid
from datetime import datetime, timezone
from app import db


class RcmRow(db.Model):
    __tablename__ = 'rcm_rows'

    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    session_id = db.Column(db.String(36), db.ForeignKey('upload_sessions.id', ondelete='CASCADE'), nullable=False)
    row_number = db.Column(db.Integer, nullable=False)
    sr_no = db.Column(db.String(50))
    process = db.Column(db.String(500))
    sub_process = db.Column(db.String(500))
    risk_description = db.Column(db.Text)
    control_description = db.Column(db.Text)
    sample_size = db.Column(db.String(50))

    suggestive_test_performed = db.Column(db.Text)
    evidence_link = db.Column(db.Text)

    evidence_link_status = db.Column(db.String(50), default='unchecked')
    edited_evidence_link = db.Column(db.Text)
    edited_link_status = db.Column(db.String(50))

    validation_status = db.Column(db.String(50), default='pending')
    validation_score = db.Column(db.Float)
    validation_reasoning = db.Column(db.Text)
    key_findings = db.Column(db.JSON)
    matched_elements = db.Column(db.Text)
    missing_elements = db.Column(db.Text)
    extra_elements = db.Column(db.Text)

    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc),
                           onupdate=lambda: datetime.now(timezone.utc))

    validation_result = db.relationship('ValidationResult', backref='rcm_row', uselist=False,
                                         cascade='all, delete-orphan',
                                         foreign_keys='ValidationResult.rcm_row_id')

    def effective_link(self):
        if self.edited_evidence_link and self.edited_link_status == 'accessible':
            return self.edited_evidence_link
        if self.evidence_link and self.evidence_link_status == 'accessible':
            return self.evidence_link
        return None

    def to_dict(self):
        return {
            'id': self.id,
            'session_id': self.session_id,
            'row_number': self.row_number,
            'sr_no': self.sr_no,
            'process': self.process,
            'sub_process': self.sub_process,
            'risk_description': self.risk_description,
            'control_description': self.control_description,
            'sample_size': self.sample_size,
            'suggestive_test_performed': self.suggestive_test_performed,
            'evidence_link': self.evidence_link,
            'evidence_link_status': self.evidence_link_status,
            'edited_evidence_link': self.edited_evidence_link,
            'edited_link_status': self.edited_link_status,
            'validation_status': self.validation_status,
            'validation_score': self.validation_score,
            'validation_reasoning': self.validation_reasoning,
            'key_findings': self.key_findings,
            'matched_elements': self.matched_elements,
            'missing_elements': self.missing_elements,
            'extra_elements': self.extra_elements,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
        }

    def __repr__(self):
        return f'<RcmRow {self.id} row={self.row_number}>'
