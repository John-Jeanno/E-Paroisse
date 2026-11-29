import React from 'react';
import { Alert, Linking, Pressable, Text } from 'react-native';

const PRIVACY_POLICY_URL = 'https://5szq.l.time4vps.cloud:18080/privacy-policy/';

type Props = {
    color: string;
};

export default function PrivacyPolicyLink({ color }: Props) {
    const openPolicy = () => {
        void Linking.openURL(PRIVACY_POLICY_URL).catch((error: unknown) => {
            console.error('Impossible d’ouvrir la politique de confidentialité.', error);
            Alert.alert('Lien indisponible', 'Impossible d’ouvrir la politique de confidentialité.');
        });
    };

    return (
        <Pressable accessibilityRole="link" onPress={openPolicy} style={{ paddingVertical: 8 }}>
            <Text style={{ color, textAlign: 'center', textDecorationLine: 'underline' }}>
                Politique de confidentialité
            </Text>
        </Pressable>
    );
}
