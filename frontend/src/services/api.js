
import axios from 'axios';

const API_BASE_URL = 'http://127.0.0.1:8000/api/';

const api = axios.create({
    baseURL: API_BASE_URL,
    headers: {
        'Content-Type': 'application/json',
    },
});

// Attach the current access token to every request.
api.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem('access_token');

        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }

        return config;
    },
    (error) => Promise.reject(error)
);

// Share one refresh request between simultaneous failed requests.
let refreshPromise = null;

api.interceptors.response.use(
    (response) => response,

    async (error) => {
        const originalRequest = error.config;

        if (!originalRequest || error.response?.status !== 401) {
            return Promise.reject(error);
        }

        const requestUrl = originalRequest.url || '';

        // Do not attempt to refresh authentication endpoints.
        if (
            requestUrl.includes('login/') ||
            requestUrl.includes('register/') ||
            requestUrl.includes('token/refresh/')
        ) {
            return Promise.reject(error);
        }

        // Prevent an infinite retry loop.
        if (originalRequest._retry) {
            return Promise.reject(error);
        }

        const refreshToken = localStorage.getItem('refresh_token');

        if (!refreshToken) {
            localStorage.removeItem('access_token');
            window.dispatchEvent(
                new Event('auth:session-expired')
            );

            return Promise.reject(error);
        }

        originalRequest._retry = true;

        try {
            if (!refreshPromise) {
                refreshPromise = axios.post(
                    `${API_BASE_URL}token/refresh/`,
                    {
                        refresh: refreshToken,
                    }
                );
            }

            const response = await refreshPromise;

            const newAccessToken = response.data.access;

            if (!newAccessToken) {
                throw new Error('No access token returned.');
            }

            localStorage.setItem(
                'access_token',
                newAccessToken
            );

            // Supports rotation if enabled in the future.
            if (response.data.refresh) {
                localStorage.setItem(
                    'refresh_token',
                    response.data.refresh
                );
            }

            originalRequest.headers =
                originalRequest.headers || {};

            originalRequest.headers.Authorization =
                `Bearer ${newAccessToken}`;

            return api(originalRequest);

        } catch (refreshError) {
            localStorage.removeItem('access_token');
            localStorage.removeItem('refresh_token');

            window.dispatchEvent(
                new Event('auth:session-expired')
            );

            return Promise.reject(refreshError);

        } finally {
            refreshPromise = null;
        }
    }
);

export default api;
