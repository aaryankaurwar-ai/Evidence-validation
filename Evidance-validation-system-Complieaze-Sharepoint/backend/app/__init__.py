import os
from flask import Flask
from flask_sqlalchemy import SQLAlchemy
from flask_jwt_extended import JWTManager
from flask_cors import CORS
from flask_migrate import Migrate
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from config import Config

db = SQLAlchemy()
jwt = JWTManager()
migrate = Migrate()
limiter = Limiter(key_func=get_remote_address)


def create_app(config_class=Config):
    app = Flask(__name__)
    app.config.from_object(config_class)

    db.init_app(app)
    jwt.init_app(app)
    migrate.init_app(app, db)
    limiter.init_app(app)

    CORS(app, resources={
        r"/api/*": {"origins": app.config['FRONTEND_URL']},
        r"/auth/*": {"origins": app.config['FRONTEND_URL']},
        r"/admin/*": {"origins": app.config['FRONTEND_URL']},
        r"/upload/*": {"origins": app.config['FRONTEND_URL']},
        r"/validation/*": {"origins": app.config['FRONTEND_URL']},
        r"/report/*": {"origins": app.config['FRONTEND_URL']},
    }, supports_credentials=True)

    os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)

    from app.routes.auth import auth_bp
    from app.routes.admin import admin_bp
    from app.routes.upload import upload_bp
    from app.routes.validation import validation_bp
    from app.routes.report import report_bp

    app.register_blueprint(auth_bp, url_prefix='/auth')
    app.register_blueprint(admin_bp, url_prefix='/admin')
    app.register_blueprint(upload_bp, url_prefix='/upload')
    app.register_blueprint(validation_bp, url_prefix='/validation')
    app.register_blueprint(report_bp, url_prefix='/report')

    from app.models import User, Invitation, UploadSession, RcmRow, ValidationResult

    @app.route('/health')
    def health():
        return {'status': 'ok', 'version': '1.0.0'}

    return app
