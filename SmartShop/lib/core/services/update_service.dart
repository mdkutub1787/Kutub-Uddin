import 'dart:io';
import 'package:flutter/material.dart';
import 'package:package_info_plus/package_info_plus.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:in_app_update/in_app_update.dart';

class UpdateService {
  UpdateService._();
  static final UpdateService instance = UpdateService._();

  static const String playStoreUrl = "https://play.google.com/store/apps/details?id=com.kutub.smart_shop";
  static bool _hasPromptedThisSession = false;

  /// Check for updates from Play Store and Supabase Config
  Future<void> checkForUpdates(BuildContext context, {bool forceCheck = false}) async {
    if (!forceCheck && _hasPromptedThisSession) return;

    // 1. First try Google Play In-App Update (official play core API)
    if (Platform.isAndroid) {
      try {
        final updateInfo = await InAppUpdate.checkForUpdate();
        if (updateInfo.updateAvailability == UpdateAvailability.updateAvailable) {
          if (updateInfo.immediateUpdateAllowed) {
            await InAppUpdate.performImmediateUpdate();
            return;
          } else if (updateInfo.flexibleUpdateAllowed) {
            final result = await InAppUpdate.startFlexibleUpdate();
            if (result == AppUpdateResult.success) {
              await InAppUpdate.completeFlexibleUpdate();
              return;
            }
          }
        }
      } catch (e) {
        debugPrint("In-App Update API check skipped (might be running locally/debug): $e");
      }
    }

    // 2. Fallback / Supabase Remote Config Version Check
    try {
      final packageInfo = await PackageInfo.fromPlatform();
      final currentVersion = packageInfo.version;

      final response = await Supabase.instance.client
          .from('system_config')
          .select('value')
          .eq('key', 'latest_version')
          .maybeSingle();

      if (response != null && response['value'] != null) {
        final latestVersion = response['value'].toString().trim();
        if (_isUpdateAvailable(currentVersion, latestVersion)) {
          _hasPromptedThisSession = true;
          if (context.mounted) {
            _showUpdateDialog(context, latestVersion, currentVersion);
          }
        }
      }
    } catch (e) {
      debugPrint("Remote config update check error: $e");
    }
  }

  static bool _isUpdateAvailable(String current, String latest) {
    try {
      List<int> curItems = current.split('.').map((e) => int.tryParse(e) ?? 0).toList();
      List<int> latItems = latest.split('.').map((e) => int.tryParse(e) ?? 0).toList();
      
      while (curItems.length < latItems.length) curItems.add(0);
      while (latItems.length < curItems.length) latItems.add(0);

      for (int i = 0; i < latItems.length; i++) {
        if (latItems[i] > curItems[i]) return true;
        if (latItems[i] < curItems[i]) return false;
      }
    } catch (_) {}
    return false;
  }

  static void _showUpdateDialog(BuildContext context, String latestVersion, String currentVersion) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    
    showDialog(
      context: context,
      barrierDismissible: false,
      builder: (ctx) => Dialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
        backgroundColor: Theme.of(context).cardColor,
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 72,
                height: 72,
                decoration: BoxDecoration(
                  color: Colors.teal.withValues(alpha: 0.12),
                  shape: BoxShape.circle,
                ),
                child: const Icon(Icons.system_update_rounded, color: Colors.teal, size: 38),
              ),
              const SizedBox(height: 20),
              const Text(
                "নতুন আপডেট উপলব্ধ!",
                style: TextStyle(fontSize: 20, fontWeight: FontWeight.w900, letterSpacing: -0.5),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 8),
              Text(
                "Smart Shop এর নতুন ভার্সন ($latestVersion) এখন Play Store এ উপলব্ধ। দারুণ সব নতুন ফিচার ও উন্নত অভিজ্ঞতার জন্য অ্যাপটি এখনই আপডেট করুন।",
                style: TextStyle(fontSize: 13, color: isDark ? Colors.grey[300] : Colors.grey[700], height: 1.4),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 24),
              SizedBox(
                width: double.infinity,
                height: 50,
                child: ElevatedButton.icon(
                  onPressed: () async {
                    final uri = Uri.parse(playStoreUrl);
                    if (await canLaunchUrl(uri)) {
                      await launchUrl(uri, mode: LaunchMode.externalApplication);
                    }
                  },
                  icon: const Icon(Icons.shop_two_rounded, color: Colors.white),
                  label: const Text(
                    "UPDATE FROM PLAY STORE",
                    style: TextStyle(fontWeight: FontWeight.bold, fontSize: 14, color: Colors.white),
                  ),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: Colors.teal,
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                    elevation: 3,
                  ),
                ),
              ),
              const SizedBox(height: 12),
              TextButton(
                onPressed: () => Navigator.pop(ctx),
                child: Text(
                  "পরে মনে করিয়ে দিন (Later)",
                  style: TextStyle(color: isDark ? Colors.grey[400] : Colors.grey[600], fontSize: 13),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
