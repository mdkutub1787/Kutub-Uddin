import 'dart:io';
import 'package:flutter/foundation.dart';
import 'package:in_app_update/in_app_update.dart';

class AppUpdateService {
  AppUpdateService._();
  static final AppUpdateService instance = AppUpdateService._();

  /// Check for update and prompt user if available
  Future<void> checkForUpdate({bool isFlexible = true}) async {
    // In-app updates are only available on Android platform
    if (kIsWeb || !Platform.isAndroid) return;

    try {
      final updateInfo = await InAppUpdate.checkForUpdate();

      if (updateInfo.updateAvailability == UpdateAvailability.updateAvailable) {
        if (isFlexible && updateInfo.flexibleUpdateAllowed) {
          // Flexible Update: Download in background
          final result = await InAppUpdate.startFlexibleUpdate();
          if (result == AppUpdateResult.success) {
            // Complete the update installation
            await InAppUpdate.completeFlexibleUpdate();
          }
        } else if (updateInfo.immediateUpdateAllowed) {
          // Immediate Update: Full-screen blocking UI
          await InAppUpdate.performImmediateUpdate();
        }
      }
    } catch (e) {
      debugPrint("In-App Update check skipped or failed: $e");
    }
  }
}
