import React, {useEffect} from 'react';
import {StatusBar} from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import {NavigationContainer} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import TodayVisitsScreen from './src/screens/TodayVisitsScreen';
import AddVisitScreen from './src/screens/AddVisitScreen';
import {syncUnsentVisits} from './src/services/syncService';

export type RootStackParamList = {TodayVisits: undefined; AddVisit: undefined};
const Stack = createNativeStackNavigator<RootStackParamList>();

export default function App() {
  useEffect(() => NetInfo.addEventListener(state => {
    if (state.isConnected === true && state.isInternetReachable === true) {
      void syncUnsentVisits().catch(error =>
        console.error('Automatic visit synchronization failed.', error),
      );
    }
  }), []);
  return <SafeAreaProvider><StatusBar barStyle="dark-content"/><NavigationContainer>
    <Stack.Navigator initialRouteName="TodayVisits" screenOptions={{headerStyle:{backgroundColor:'#f4f6f3'},headerShadowVisible:false,headerTintColor:'#15231e',contentStyle:{backgroundColor:'#f4f6f3'}}}>
      <Stack.Screen name="TodayVisits" component={TodayVisitsScreen} options={{headerShown:false}}/>
      <Stack.Screen name="AddVisit" component={AddVisitScreen} options={{title:'Add visit'}}/>
    </Stack.Navigator>
  </NavigationContainer></SafeAreaProvider>;
}
