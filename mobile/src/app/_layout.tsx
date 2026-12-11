import React from 'react';
import {Stack} from 'expo-router';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {JournalProvider} from '../JournalContext';

export default function RootLayout(){return <SafeAreaProvider><JournalProvider><Stack screenOptions={{headerShown:false}}><Stack.Screen name="(tabs)"/></Stack></JournalProvider></SafeAreaProvider>}
