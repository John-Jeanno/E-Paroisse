import React, { useEffect, useState } from 'react';
import { Alert, Button, FlatList, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { isAxiosError } from 'axios';
import OfflineNotice from '../components/OfflineNotice';
import PrivacyPolicyLink from '../components/PrivacyPolicyLink';
import { fetchGroups } from '../api/groupService';
import { deleteAccount, fetchProfile, updateProfile } from '../api/profileService';
import { clearOfflineAccountData } from '../api/offlineStorage';
import { clearToken, getToken } from '../api/tokenStorage';
import { RootStackParamList } from '../navigation/AppNavigator';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTheme } from '../theme/LiturgicalTheme';
import useResponsiveLayout from '../hooks/useResponsiveLayout';

type GroupItem = {
    id: string;
    name: string;
};

type Props = NativeStackScreenProps<RootStackParamList, 'Profil'>;

export default function ProfileScreen({ navigation }: Props) {
    const theme = useTheme();
    const { formMaxWidth, horizontalPadding } = useResponsiveLayout();
    const [firstName, setFirstName] = useState('');
    const [lastName, setLastName] = useState('');
    const [email, setEmail] = useState('');
    const [selectedEntityNames, setSelectedEntityNames] = useState<string[]>([]);
    const [groups, setGroups] = useState<GroupItem[]>([]);
    const [message, setMessage] = useState('');
    const [showDeleteForm, setShowDeleteForm] = useState(false);
    const [deletionPassword, setDeletionPassword] = useState('');
    const [isDeletingAccount, setIsDeletingAccount] = useState(false);

    useEffect(() => {
        const loadProfile = async () => {
            try {
                const profile = await fetchProfile();
                setFirstName(profile.first_name || '');
                setLastName(profile.last_name || '');
                setEmail(profile.email || '');
                setSelectedEntityNames(
                    profile.parish_entity_names?.length
                        ? profile.parish_entity_names
                        : profile.group_name ? [profile.group_name] : [],
                );
            } catch {
                setMessage('Impossible de charger le profil.');
            }
        };

        const loadGroups = async () => {
            try {
                const groupData = await fetchGroups();
                setGroups(groupData);
            } catch {
                // ignore group load failure, keep custom entry
            }
        };

        loadProfile();
        loadGroups();
    }, []);

    const handleSave = async () => {
        if (selectedEntityNames.length === 0) {
            setMessage('Sélectionnez au moins une entité paroissiale.');
            return;
        }
        try {
            await updateProfile({
                first_name: firstName,
                last_name: lastName,
                email: email.trim().toLowerCase(),
                parish_entity_names: selectedEntityNames,
            });
            setMessage('Profil mis à jour.');
        } catch (error) {
            const emailError = isAxiosError<{ email?: string | string[] }>(error)
                ? error.response?.data?.email
                : undefined;
            setMessage(
                (Array.isArray(emailError) ? emailError[0] : emailError)
                || 'Erreur lors de la mise à jour du profil.',
            );
        }
    };

    const toggleEntity = (name: string) => {
        setSelectedEntityNames((selected) => selected.includes(name)
            ? selected.filter((item) => item !== name)
            : [...selected, name]);
    };

    const handleLogout = async () => {
        await clearToken();
        navigation.reset({ index: 0, routes: [{ name: 'Auth' }] });
    };

    const performAccountDeletion = async () => {
        setIsDeletingAccount(true);
        try {
            const token = await getToken();
            if (!token) {
                setMessage('Session introuvable. Reconnectez-vous avant de supprimer votre compte.');
                return;
            }
            await deleteAccount(deletionPassword);
            let localCleanupFailed = false;
            try {
                await clearOfflineAccountData(token);
            } catch (error) {
                console.error('Échec du nettoyage des données hors ligne après suppression du compte.', error);
                localCleanupFailed = true;
            }
            try {
                await clearToken();
            } catch (error) {
                console.error('Échec de la suppression du jeton après suppression du compte.', error);
                localCleanupFailed = true;
            }
            navigation.reset({ index: 0, routes: [{ name: 'Auth' }] });
            if (localCleanupFailed) {
                Alert.alert(
                    'Compte supprimé',
                    'Votre compte a été supprimé. Certaines données locales n’ont pas pu être effacées automatiquement.',
                );
            }
        } catch (error) {
            const detail = isAxiosError<{ detail?: string }>(error)
                ? error.response?.data?.detail
                : undefined;
            setMessage(detail || 'La suppression a échoué. Vérifiez votre connexion et réessayez.');
        } finally {
            setIsDeletingAccount(false);
        }
    };

    const handleDeleteAccount = () => {
        if (!deletionPassword) {
            setMessage('Saisissez votre mot de passe pour confirmer la suppression.');
            return;
        }
        Alert.alert(
            'Supprimer définitivement le compte ?',
            'Cette action est irréversible. Vos données personnelles liées au compte seront supprimées.',
            [
                { text: 'Annuler', style: 'cancel' },
                { text: 'Supprimer', style: 'destructive', onPress: () => { void performAccountDeletion(); } },
            ],
        );
    };

    return (
        <ScrollView
            style={{ flex: 1, backgroundColor: theme.background }}
            contentContainerStyle={[
                styles.container,
                { backgroundColor: theme.background, maxWidth: formMaxWidth, paddingHorizontal: horizontalPadding },
            ]}
            keyboardShouldPersistTaps="handled"
        >
            <OfflineNotice />
            <Text style={[styles.title, { color: theme.primary }]}>Mon profil</Text>
            <TextInput
                style={[styles.input, { borderColor: theme.primary, color: theme.text }]}
                placeholder="Prénom"
                placeholderTextColor="#999"
                value={firstName}
                onChangeText={setFirstName}
            />
            <TextInput
                style={[styles.input, { borderColor: theme.primary, color: theme.text }]}
                placeholder="Nom"
                placeholderTextColor="#999"
                value={lastName}
                onChangeText={setLastName}
            />
            <TextInput
                style={[styles.input, { borderColor: theme.primary, color: theme.text }]}
                placeholder="Adresse e-mail (pour récupérer le mot de passe)"
                placeholderTextColor="#999"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                value={email}
                onChangeText={setEmail}
            />
            {groups.length > 0 ? (
                <View style={styles.groupContainer}>
                    <Text style={[styles.groupLabel, { color: theme.text }]}>Entités paroissiales</Text>
                    <FlatList
                        data={groups}
                        horizontal
                        keyExtractor={(item) => item.id}
                        renderItem={({ item }) => (
                            <TouchableOpacity
                                accessibilityRole="checkbox"
                                accessibilityState={{ checked: selectedEntityNames.includes(item.name) }}
                                style={[
                                    styles.groupChip,
                                    { borderColor: theme.accent, backgroundColor: theme.card },
                                    selectedEntityNames.includes(item.name) && { backgroundColor: theme.primary, borderColor: theme.primary },
                                ]}
                                onPress={() => toggleEntity(item.name)}
                            >
                                <Text style={[
                                    styles.groupChipText,
                                    { color: theme.primary },
                                    selectedEntityNames.includes(item.name) && styles.groupChipTextSelected,
                                ]}>
                                    {selectedEntityNames.includes(item.name) ? '✓ ' : ''}{item.name}
                                </Text>
                            </TouchableOpacity>
                        )}
                        showsHorizontalScrollIndicator={false}
                    />
                </View>
            ) : null}
            <Button title="Enregistrer" color={theme.primary} onPress={handleSave} />
            <PrivacyPolicyLink color={theme.primary} />
            <View style={styles.logoutButton}>
                <Button title="Déconnexion" color="#b42318" onPress={handleLogout} />
            </View>
            <View style={styles.deleteAccountSection}>
                <Button
                    title={showDeleteForm ? 'Annuler la suppression' : 'Supprimer mon compte'}
                    color="#b42318"
                    onPress={() => {
                        setShowDeleteForm((visible) => !visible);
                        setDeletionPassword('');
                    }}
                />
                {showDeleteForm ? (
                    <>
                        <Text style={[styles.deleteDescription, { color: theme.text }]}>
                            La suppression est immédiate et irréversible. Les documents officiels de la paroisse peuvent être conservés sans lien avec votre compte.
                        </Text>
                        <TextInput
                            style={[styles.input, { borderColor: theme.primary, color: theme.text }]}
                            placeholder="Mot de passe actuel"
                            placeholderTextColor="#999"
                            value={deletionPassword}
                            onChangeText={setDeletionPassword}
                            secureTextEntry
                            autoComplete="current-password"
                            editable={!isDeletingAccount}
                        />
                        <Button
                            title={isDeletingAccount ? 'Suppression en cours…' : 'Confirmer la suppression'}
                            color="#8c1d2c"
                            onPress={handleDeleteAccount}
                            disabled={isDeletingAccount}
                        />
                    </>
                ) : null}
            </View>
            {message ? <Text style={[styles.message, { color: theme.text }]}>{message}</Text> : null}
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: {
        flexGrow: 1,
        width: '100%',
        alignSelf: 'center',
        padding: 24,
        backgroundColor: '#fff',
    },
    title: {
        fontSize: 22,
        fontWeight: 'bold',
        marginBottom: 16,
    },
    input: {
        borderWidth: 1,
        borderColor: '#ccc',
        borderRadius: 8,
        padding: 12,
        marginBottom: 16,
    },
    message: {
        marginTop: 16,
        color: '#333',
    },
    logoutButton: {
        marginTop: 16,
    },
    deleteAccountSection: {
        marginTop: 24,
    },
    deleteDescription: {
        marginVertical: 12,
        lineHeight: 20,
    },
    groupContainer: {
        marginBottom: 16,
    },
    groupLabel: {
        fontSize: 14,
        marginBottom: 8,
        color: '#555',
    },
    groupChip: {
        paddingVertical: 8,
        paddingHorizontal: 14,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: '#b9d8e8',
        marginRight: 10,
        backgroundColor: '#fff',
    },
    groupChipSelected: {
        backgroundColor: '#6b4e3d',
    },
    groupChipText: {
        color: '#6b4e3d',
    },
    groupChipTextSelected: {
        color: '#fff',
    },
});
