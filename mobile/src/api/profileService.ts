import apiClient from './apiClient';

export type UserProfile = {
    first_name: string;
    last_name: string;
    email: string;
    group_name: string | null;
    parish_entity_names: string[];
    is_staff: boolean;
};

export async function fetchProfile() {
    const response = await apiClient.get<UserProfile>('/auth/profile/');
    return response.data;
}

export async function updateProfile(profileData: {
    first_name?: string;
    last_name?: string;
    email?: string;
    group_name?: string;
    parish_entity_names?: string[];
}) {
    const response = await apiClient.put('/auth/profile/', profileData);
    return response.data;
}

export async function deleteAccount(password: string) {
    await apiClient.delete('/auth/account/', { data: { password } });
}
