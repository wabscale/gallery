"""Symmetric encryption for secrets stored in the database (OAuth tokens)."""
import base64
import hashlib

from cryptography.fernet import Fernet
from flask import current_app


def _fernet():
    digest = hashlib.sha256(f"{current_app.config['SECRET_KEY']}|secret-box".encode()).digest()
    return Fernet(base64.urlsafe_b64encode(digest))


def encrypt(value):
    return _fernet().encrypt(value.encode()).decode() if value else None


def decrypt(token):
    return _fernet().decrypt(token.encode()).decode() if token else None
