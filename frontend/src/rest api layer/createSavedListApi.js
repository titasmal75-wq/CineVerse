import api from "./authApi.js";

export function createSavedListApi(endpoint, { listKey, itemKey = "item" }) {
    return {
        getItems: async () => {
            const { data } = await api.get(endpoint);
            return data[listKey] || [];
        },

        addItem: async (movie) => {
            const { data } = await api.post(endpoint, movie);
            return data[itemKey];
        },

        toggleItem: async (movie) => {
            const { data } = await api.post(`${endpoint}/toggle`, movie);
            return data;
        },

        removeItem: async (movieId) => {
            const { data } = await api.delete(`${endpoint}/${movieId}`);
            return data;
        },

        clearItems: async () => {
            const { data } = await api.delete(endpoint);
            return data;
        }
    };
}
