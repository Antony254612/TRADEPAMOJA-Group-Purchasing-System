
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Brand from '../components/Brand';
import './Register.css';

function Register() {
    const navigate = useNavigate();
    const { register } = useAuth();

    const [formData, setFormData] = useState({
        username: '',
        first_name: '',
        last_name: '',
        email: '',
        password: '',
        password_confirm: '',
    });

    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleChange = (event) => {
        const { name, value } = event.target;

        setFormData((previousData) => ({
            ...previousData,
            [name]: value,
        }));
    };

    const handleSubmit = async (event) => {
        event.preventDefault();

        setError('');
        setLoading(true);

        try {
            await register(formData);

            alert('Registration successful! Please log in.');

            navigate('/login');
        } catch (err) {
            console.error('Registration error:', err);

            const responseData = err.response?.data;

            if (responseData) {
                const messages = Object.entries(responseData).map(
                    ([field, fieldMessages]) => {
                        const messageText = Array.isArray(fieldMessages)
                            ? fieldMessages.join(' ')
                            : String(fieldMessages);

                        return `${field}: ${messageText}`;
                    }
                );

                setError(messages.join(' | '));
            } else {
                setError('Registration failed. Please try again.');
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <main className="register-page">
            <div className="register-topbar">
                <Brand to="/" size="normal" />

                <Link to="/" className="register-home-link">
                    Back to home
                </Link>
            </div>

            <div className="register-main">
                <section className="register-panel">
                    <div className="register-heading">
                        <span className="register-eyebrow">
                            JOIN THE COMMUNITY
                        </span>

                        <h1>Create your account.</h1>

                        <p>
                            Get started with TradePamoja and discover
                            the benefits of buying together.
                        </p>
                    </div>

                    {error && (
                        <div className="register-error" role="alert">
                            <span className="register-error-icon">!</span>
                            <span>{error}</span>
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="register-form">
                        <div className="register-field">
                            <label htmlFor="register-username">
                                Username
                            </label>

                            <input
                                id="register-username"
                                type="text"
                                name="username"
                                placeholder="Choose a username"
                                value={formData.username}
                                onChange={handleChange}
                                autoComplete="username"
                                required
                            />
                        </div>

                        <div className="register-name-row">
                            <div className="register-field">
                                <label htmlFor="register-first-name">
                                    First name
                                </label>

                                <input
                                    id="register-first-name"
                                    type="text"
                                    name="first_name"
                                    placeholder="First name"
                                    value={formData.first_name}
                                    onChange={handleChange}
                                    autoComplete="given-name"
                                    required
                                />
                            </div>

                            <div className="register-field">
                                <label htmlFor="register-last-name">
                                    Last name
                                </label>

                                <input
                                    id="register-last-name"
                                    type="text"
                                    name="last_name"
                                    placeholder="Last name"
                                    value={formData.last_name}
                                    onChange={handleChange}
                                    autoComplete="family-name"
                                    required
                                />
                            </div>
                        </div>

                        <div className="register-field">
                            <label htmlFor="register-email">
                                Email address
                            </label>

                            <input
                                id="register-email"
                                type="email"
                                name="email"
                                placeholder="you@example.com"
                                value={formData.email}
                                onChange={handleChange}
                                autoComplete="email"
                                required
                            />
                        </div>

                        <div className="register-field">
                            <label htmlFor="register-password">
                                Password
                            </label>

                            <input
                                id="register-password"
                                type="password"
                                name="password"
                                placeholder="Create a password"
                                value={formData.password}
                                onChange={handleChange}
                                autoComplete="new-password"
                                minLength={8}
                                required
                            />

                            <span className="register-field-hint">
                                Use at least 8 characters.
                            </span>
                        </div>

                        <div className="register-field">
                            <label htmlFor="register-password-confirm">
                                Confirm password
                            </label>

                            <input
                                id="register-password-confirm"
                                type="password"
                                name="password_confirm"
                                placeholder="Enter your password again"
                                value={formData.password_confirm}
                                onChange={handleChange}
                                autoComplete="new-password"
                                required
                            />
                        </div>

                        <button
                            type="submit"
                            className="register-submit"
                            disabled={loading}
                        >
                            {loading ? (
                                <>
                                    <span className="register-spinner" />
                                    Creating your account...
                                </>
                            ) : (
                                <>
                                    Create your account
                                    <span aria-hidden="true">→</span>
                                </>
                            )}
                        </button>
                    </form>

                    <div className="register-login">
                        <span>Already have an account?</span>
                        <Link to="/login">Log in</Link>
                    </div>

                    <div className="register-security">
                        <span aria-hidden="true">✓</span>
                        Your journey towards smarter purchasing starts here.
                    </div>
                </section>

                <aside className="register-showcase">
                    <div className="register-showcase-content">
                        <div className="register-showcase-brand">
                            <Brand to="/" size="large" />
                        </div>

                        <span className="register-showcase-label">
                            BUY TOGETHER. SAVE TOGETHER.
                        </span>

                        <h2>
                            Your business.
                            <br />
                            More buying power.
                        </h2>

                        <p>
                            TradePamoja brings traders together to access
                            better wholesale prices through collective
                            purchasing.
                        </p>

                        <div className="register-benefits">
                            <div>
                                <span className="register-benefit-check">✓</span>
                                <span>Connect with other traders</span>
                            </div>

                            <div>
                                <span className="register-benefit-check">✓</span>
                                <span>Access competitive wholesale prices</span>
                            </div>

                            <div>
                                <span className="register-benefit-check">✓</span>
                                <span>Manage group purchases and orders</span>
                            </div>

                            <div>
                                <span className="register-benefit-check">✓</span>
                                <span>Make payments conveniently</span>
                            </div>
                        </div>
                    </div>

                    <div className="register-showcase-footer">
                        <span>TRADEPAMOJA</span>
                        <span>POWERED BY COLLECTIVE BUYING</span>
                    </div>
                </aside>
            </div>

            <footer className="register-footer">
                © {new Date().getFullYear()} TradePamoja. All rights reserved.
            </footer>
        </main>
    );
}

export default Register;
