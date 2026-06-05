from dotenv import load_dotenv
load_dotenv()  # ← MUST be first, before any other imports

from flask import Flask, render_template, session, redirect, url_for
from flask_cors import CORS
from app.routes import api
from database.db import init_db

app = Flask(__name__,
            static_folder='static',
            template_folder='templates')

app.secret_key = 'truthlens_secret_2026'
CORS(app)
app.register_blueprint(api, url_prefix='/api')

init_db()

@app.route('/')
def index():
    if 'user_id' not in session:
        return redirect(url_for('login'))
    return render_template('index.html',
                           user_email=session.get('user_email', ''))

@app.route('/login')
def login():
    if 'user_id' in session:
        return redirect(url_for('index'))
    return render_template('login.html')

@app.route('/logout')
def logout():
    session.clear()
    return redirect(url_for('login'))

if __name__ == '__main__':
    app.run(debug=True, port=5000)