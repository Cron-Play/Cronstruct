
import { StyleSheet } from 'react-native';

export const colors = {
  primary: '#007AFF',
  secondary: '#5856D6',
  success: '#34C759',
  warning: '#FF9500',
  error: '#FF3B30',
  background: '#000000',
  backgroundAlt: '#1C1C1E',
  card: '#1C1C1E',
  border: '#38383A',
  text: '#FFFFFF',
  textSecondary: '#8E8E93',
  highlight: 'rgba(0, 122, 255, 0.15)',
  tabBarBackground: 'rgba(28, 28, 30, 0.95)',
  tabBarBorder: 'rgba(56, 56, 58, 0.5)',
};

export const borderColor = colors.border;
export const appleRed = colors.error;

export const commonStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  text: {
    color: colors.text,
    fontSize: 16,
  },
  textSecondary: {
    color: colors.textSecondary,
    fontSize: 14,
  },
  button: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
});
