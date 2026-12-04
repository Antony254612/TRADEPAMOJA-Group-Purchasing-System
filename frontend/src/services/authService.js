
import api from './api';

const register = async (userData) => {
    const response = await api.post('register/', userData);
    return response.data;
};

const login = async (username, password) => {
    const response = await api.post('login/', {
        username,
        password,
    });

    if (response.data.access && response.data.refresh) {
        localStorage.setItem('access_token', response.data.access);
        localStorage.setItem('refresh_token', response.data.refresh);
    }

    return response.data;
};

const logout = async () => {
    const refreshToken = localStorage.getItem('refresh_token');

    try {
        if (refreshToken) {
            await api.post('logout/', {
                refresh: refreshToken,
            });
        }
    } finally {
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
    }
};

const getCurrentUser = async () => {
    const response = await api.get('me/');
    return response.data;
};

const authService = {
    register,
    login,
    logout,
    getCurrentUser,
};

export default authService;
