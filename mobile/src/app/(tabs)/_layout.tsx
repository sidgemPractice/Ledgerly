import React from 'react';
import {Tabs} from 'expo-router';
export default function TabLayout(){return <Tabs screenOptions={{headerShown:false,tabBarStyle:{display:'none'}}}><Tabs.Screen name="index"/><Tabs.Screen name="activity"/><Tabs.Screen name="add"/><Tabs.Screen name="ask"/><Tabs.Screen name="net-worth"/></Tabs>}
