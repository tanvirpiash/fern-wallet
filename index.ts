// English only (user decision): must run before anything reads Locale.getDefault().
import '@ivy/wallet/EnglishOnly';

import { registerWidgetTaskHandler } from 'react-native-android-widget';

// Background task definitions (expo-task-manager requires them at module scope, on every start incl. headless).
import '@ivy/wallet/domain/deprecated/logic/notification/TransactionReminderLogic';
import '@ivy/drivebackup/work/DriveAutoBackupScheduler';

import { widgetTaskHandler } from '@ivy/wallet/IvyAndroidApp';

registerWidgetTaskHandler(widgetTaskHandler);

// Expo Router: the app root is src/app/_layout.tsx (RootActivity around the screen stack); after the setup imports.
import 'expo-router/entry';
