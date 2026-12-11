
import {
    createContext,
    useContext,
    useEffect,
    useState,
} from 'react';

import authService from '../services/authService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    // Restore the authenticated user when the application starts.
    useEffect(() => {
        let isMounted = true;

        const loadUser = async () => {
            const token = localStorage.getItem('access_token');

            if (!token) {
                if (isMounted) {
                    setLoading(false);
                }
                return;
            }

            try {
                const currentUser =
                    await authService.getCurrentUser();

                if (isMounted) {
                    setUser(currentUser);
                }
            } catch (error) {
                console.error(
                    'Unable to restore user session:',
                    error
                );

                authService.logout().catch((logoutError) => {
                    console.error(
                        'Session cleanup failed:',
                        logoutError
                    );
                });

                if (isMounted) {
                    setUser(null);
                }
            } finally {
                if (isMounted) {
                    setLoading(false);
                }
            }
        };

        loadUser();

        return () => {
            isMounted = false;
        };
    }, []);

    // Handle sessions that cannot be refreshed.
    useEffect(() => {
        const handleSessionExpired = () => {
            setUser(null);
        };

        window.addEventListener(
            'auth:session-expired',
            handleSessionExpired
        );

        return () => {
            window.removeEventListener(
                'auth:session-expired',
                handleSessionExpired
            );
        };
    }, []);

    // Register a new account.
    const register = async (userData) => {
        return await authService.register(userData);
    };

    // Authenticate the user and retrieve their profile.
    const login = async (username, password) => {
        await authService.login(username, password);

        try {
            const currentUser =
                await authService.getCurrentUser();

            setUser(currentUser);

            return currentUser;
        } catch (error) {
            await authService.logout().catch((logoutError) => {
                console.error(
                    'Login session cleanup failed:',
                    logoutError
                );
            });

            setUser(null);

            throw error;
        }
    };

    // Log out and clear the authenticated user.
    const logout = async () => {
        try {
            await authService.logout();
        } catch (error) {
            console.error(
                'Logout request failed:',
                error
            );
        } finally {
            setUser(null);
        }
    };

    const value = {
        user,
        loading,
        register,
        login,
        logout,
        isAuthenticated: Boolean(user),
    };

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    return useContext(AuthContext);
}
