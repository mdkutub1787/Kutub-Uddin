import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../routes/app_routes.dart';
import '../../auth/riverpod/auth_notifier.dart';
import '../../../core/constants/constants.dart';
import '../../../core/providers.dart';
import '../../../services/app_update_service.dart';

class SplashScreen extends ConsumerStatefulWidget {
  const SplashScreen({super.key});

  @override
  ConsumerState<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends ConsumerState<SplashScreen> with SingleTickerProviderStateMixin {
  late AnimationController _controller;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      duration: const Duration(seconds: 2),
      vsync: this,
    )..repeat(); // Icon will keep spinning professionally
    
    _initializeApp();
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  Future<void> _initializeApp() async {
    // 1. Check for Google Play Store in-app update in background safely
    try {
      AppUpdateService.instance.checkForUpdate(isFlexible: true);
    } catch (_) {}

    // Wait minimal time for splash animation (1.2s)
    await Future.delayed(const Duration(milliseconds: 1200));
    if (!mounted) return;

    try {
      final client = ref.read(supabaseClientProvider);

      // 2. Check Maintenance Mode with 2 second timeout
      try {
        final configRes = await client
            .from(AppConstants.systemConfigTable)
            .select()
            .eq('key', 'maintenance_mode')
            .maybeSingle()
            .timeout(const Duration(seconds: 2));
            
        if (configRes != null && configRes['value'] == 'true') {
          if (mounted) _showMaintenanceDialog();
          return;
        }
      } catch (e) {
        debugPrint("Config check skipped/timeout: $e");
      }

      // 3. Check Auth and User Session
      final session = client.auth.currentSession;
      if (session != null) {
        try {
          // Check if active with timeout
          final userRes = await client
              .from(AppConstants.usersTable)
              .select('isActive, role')
              .eq('id', session.user.id)
              .maybeSingle()
              .timeout(const Duration(seconds: 2));

          if (userRes != null && userRes['isActive'] == false) {
            await client.auth.signOut();
            if (mounted) _showAccountBlockedDialog();
            return;
          }

          // Fetch user in authNotifier
          try {
            await ref.read(authNotifierProvider.notifier).loadUser().timeout(const Duration(seconds: 2));
          } catch (_) {}

          final user = ref.read(authNotifierProvider).value;

          if (mounted) {
            final role = user?.role ?? userRes?['role'];
            if (role == 'admin' || role == 'super_admin' || role == 'owner') {
              Navigator.pushReplacementNamed(context, AppRoutes.adminDashboard);
            } else if (role == 'delivery_man') {
              Navigator.pushReplacementNamed(context, AppRoutes.deliveryDashboard);
            } else {
              Navigator.pushReplacementNamed(context, AppRoutes.main);
            }
          }
        } catch (e) {
          debugPrint("User data load error, fallback navigating: $e");
          if (mounted) Navigator.pushReplacementNamed(context, AppRoutes.main);
        }
      } else {
        if (mounted) Navigator.pushReplacementNamed(context, AppRoutes.login);
      }
    } catch (e) {
      debugPrint("Fatal splash routing error: $e");
      if (mounted) Navigator.pushReplacementNamed(context, AppRoutes.login);
    }
  }

  void _showMaintenanceDialog() {
    showDialog(context: context, barrierDismissible: false, builder: (ctx) => AlertDialog(title: const Text("Under Maintenance"), content: const Text("Smart Shop is currently undergoing maintenance. Please try again later."), actions: [TextButton(onPressed: () => {}, child: const Text("Exit"))]));
  }

  void _showAccountBlockedDialog() {
    showDialog(context: context, barrierDismissible: false, builder: (ctx) => AlertDialog(title: const Text("Account Deactivated"), content: const Text("Your account has been deactivated. Please contact support."), actions: [TextButton(onPressed: () => Navigator.pop(ctx), child: const Text("OK"))]));
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.white,
      body: Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            // Premium 3D Flipping App Icon Loading
            AnimatedBuilder(
              animation: _controller,
              builder: (_, child) {
                final transform = Matrix4.identity()
                  ..setEntry(3, 2, 0.001)
                  ..rotateY(_controller.value * 2 * math.pi);
                return Transform(
                  transform: transform,
                  alignment: Alignment.center,
                  child: child,
                );
              },
              child: ClipRRect(
                borderRadius: BorderRadius.circular(24),
                child: Image.asset(
                  'assets/images/app_icon.png', 
                  width: 120, 
                  height: 120,
                  fit: BoxFit.cover,
                  errorBuilder: (context, error, stackTrace) => const Icon(Icons.shopping_cart_rounded, size: 80, color: Colors.teal)
                ),
              ),
            ),
            const SizedBox(height: 40),
            const Text(
              "SMART SHOP",
              style: TextStyle(fontSize: 22, fontWeight: FontWeight.w900, letterSpacing: 2, color: Colors.black87),
            ),
            const SizedBox(height: 8),
            Text(
              "Your Premium Marketplace",
              style: TextStyle(fontSize: 12, color: Colors.grey[500], fontWeight: FontWeight.w500),
            ),
          ],
        ),
      ),
    );
  }
}
