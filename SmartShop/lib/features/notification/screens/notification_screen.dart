import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:easy_localization/easy_localization.dart';
import 'package:intl/intl.dart';
import '../../../core/riverpod/settings_notifier.dart';
import '../riverpod/notification_notifier.dart';
import '../../support/riverpod/support_notifier.dart';
import '../../auth/riverpod/auth_notifier.dart';
import '../../../core/app_strings.dart';
import '../../../routes/app_routes.dart';
import '../../support/screens/support_screen.dart';
import 'package:smart_shop/widgets/custom_loading.dart';

class NotificationScreen extends ConsumerStatefulWidget {
  const NotificationScreen({super.key});

  @override
  ConsumerState<NotificationScreen> createState() => _NotificationScreenState();
}

class _NotificationScreenState extends ConsumerState<NotificationScreen> with SingleTickerProviderStateMixin {
  late TabController _tabController;

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 2, vsync: this);
    
    WidgetsBinding.instance.addPostFrameCallback((_) {
      ref.read(notificationNotifierProvider.notifier).loadNotifications();
    });
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final noticeState = ref.watch(notificationNotifierProvider);
    final auth = ref.watch(authNotifierProvider).value;
    
    final isAdmin = auth?.role == 'admin' || auth?.role == 'super_admin';

    final settings = ref.watch(settingsProvider);
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Scaffold(
      backgroundColor: Theme.of(context).scaffoldBackgroundColor,
      body: Column(
        children: [
          _buildPremiumHeader(0, 0, isAdmin, settings),
          Expanded(
            child: TabBarView(
              controller: _tabController,
              children: [
                _buildNoticeTab(noticeState, isAdmin, ref),
                const SupportScreen(isEmbedded: true),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildPremiumHeader(int noticeCount, int supportCount, bool isAdmin, dynamic settings) {
    return Container(
      padding: EdgeInsets.only(top: MediaQuery.of(context).padding.top, bottom: 20),
      decoration: BoxDecoration(
        color: settings.primaryColor,
        borderRadius: const BorderRadius.only(
          bottomLeft: Radius.circular(30),
          bottomRight: Radius.circular(30),
        ),
        boxShadow: const [
          BoxShadow(color: Colors.black26, blurRadius: 10, offset: Offset(0, 5))
        ],
      ),
      child: Column(
        children: [
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 10),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                GestureDetector(
                  onTap: () => Navigator.pop(context),
                  child: Container(
                    padding: const EdgeInsets.all(8),
                    decoration: BoxDecoration(color: Colors.white.withValues(alpha: 0.1), shape: BoxShape.circle),
                    child: const Icon(Icons.arrow_back_ios_new_rounded, color: Colors.white, size: 18),
                  ),
                ),
                Text(
                  AppStrings.notificationCenter.tr(),
                  style: const TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold),
                ),
                if (isAdmin)
                  GestureDetector(
                    onTap: () => _showAddEditDialog(context, ref),
                    child: Container(
                      padding: const EdgeInsets.all(8),
                      decoration: BoxDecoration(color: Colors.white.withValues(alpha: 0.1), shape: BoxShape.circle),
                      child: const Icon(Icons.add_rounded, color: Colors.white, size: 20),
                    ),
                  )
                else
                  const SizedBox(width: 36),
              ],
            ),
          ),
          const SizedBox(height: 15),
          Container(
            height: 45,
            margin: const EdgeInsets.symmetric(horizontal: 20),
            decoration: BoxDecoration(
              color: Colors.white.withValues(alpha: 0.1),
              borderRadius: BorderRadius.circular(25),
            ),
            child: TabBar(
              controller: _tabController,
              dividerColor: Colors.transparent,
              indicatorSize: TabBarIndicatorSize.tab,
              indicator: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(25),
                boxShadow: [
                  BoxShadow(color: Colors.black.withValues(alpha: 0.1), blurRadius: 4, offset: const Offset(0, 2))
                ]
              ),
              labelColor: settings.primaryColor,
              unselectedLabelColor: Colors.white70,
              labelStyle: const TextStyle(fontWeight: FontWeight.bold, fontSize: 14),
              tabs: [
                Tab(text: AppStrings.notices.tr()),
                Tab(text: AppStrings.support.tr()),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildNoticeTab(AsyncValue<List<dynamic>> noticeState, bool isAdmin, WidgetRef ref) {
    return noticeState.when(
      data: (notifications) => notifications.isEmpty
          ? _buildEmptyState()
          : RefreshIndicator(
              onRefresh: () => ref.read(notificationNotifierProvider.notifier).loadNotifications(),
              child: ListView.builder(
                padding: const EdgeInsets.all(16),
                itemCount: notifications.length,
                itemBuilder: (context, index) {
                  final notification = notifications[index];
                  return _buildNotificationCard(context, notification, isAdmin, ref);
                },
              ),
            ),
      loading: () => const Center(child: CustomLoading()),
      error: (e, st) => Center(child: Text("Error: $e")),
    );
  }

  Widget _buildEmptyState() {
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(Icons.notifications_off_outlined, size: 80, color: Colors.grey[300]),
          const SizedBox(height: 16),
          Text(AppStrings.noNotifications.tr(), style: TextStyle(color: Colors.grey[600], fontSize: 16)),
        ],
      ),
    );
  }

  Widget _buildNotificationCard(BuildContext context, dynamic notification, bool isAdmin, WidgetRef ref) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final settings = ref.watch(settingsProvider);
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      decoration: BoxDecoration(
        color: Theme.of(context).cardColor,
        borderRadius: BorderRadius.circular(20),
        border: isDark ? Border.all(color: const Color(0xFF334155)) : null,
        boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: isDark ? 0.2 : 0.03), blurRadius: 10, offset: const Offset(0, 4))],
      ),
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          borderRadius: BorderRadius.circular(20),
          onTap: () => Navigator.pushNamed(context, AppRoutes.notificationDetails, arguments: notification),
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: settings.primaryColor.withValues(alpha: 0.15),
                    borderRadius: BorderRadius.circular(16),
                  ),
                  child: Icon(Icons.notifications_active_rounded, color: settings.primaryColor, size: 24),
                ),
                const SizedBox(width: 16),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Expanded(
                            child: Text(
                              notification.title, 
                              style: TextStyle(
                                fontWeight: FontWeight.bold, 
                                fontSize: 15,
                                color: isDark ? Colors.white : Colors.black87,
                              ),
                              maxLines: 1, 
                              overflow: TextOverflow.ellipsis
                            ),
                          ),
                          Text(
                            DateFormat('dd MMM').format(notification.date), 
                            style: TextStyle(color: isDark ? Colors.grey[400] : Colors.grey[500], fontSize: 11)
                          ),
                        ],
                      ),
                      const SizedBox(height: 6),
                      Text(
                        notification.message, 
                        style: TextStyle(color: isDark ? Colors.grey[300] : Colors.grey[600], fontSize: 13), 
                        maxLines: 2, 
                        overflow: TextOverflow.ellipsis
                      ),
                      if (isAdmin) ...[
                        const SizedBox(height: 10),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.end,
                          children: [
                            GestureDetector(
                              onTap: () => _showAddEditDialog(context, ref, notification: notification),
                              child: const Icon(Icons.edit_rounded, color: Colors.blue, size: 18),
                            ),
                            const SizedBox(width: 16),
                            GestureDetector(
                              onTap: () => ref.read(notificationNotifierProvider.notifier).deleteNotification(notification.id),
                              child: const Icon(Icons.delete_rounded, color: Colors.red, size: 18),
                            ),
                          ],
                        )
                      ],
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  void _showAddEditDialog(BuildContext context, WidgetRef ref, {dynamic notification}) {
    final titleController = TextEditingController(text: notification?.title ?? "");
    final messageController = TextEditingController(text: notification?.message ?? "");

    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(notification == null ? "Add Notification" : "Edit Notification"),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(controller: titleController, decoration: const InputDecoration(labelText: "Title")),
            TextField(controller: messageController, decoration: const InputDecoration(labelText: "Message"), maxLines: 3),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text("Cancel")),
          ElevatedButton(
            onPressed: () async {
              if (notification == null) {
                await ref.read(notificationNotifierProvider.notifier).sendNotification(
                  title: titleController.text.trim(),
                  message: messageController.text.trim(),
                );
              } else {
                await ref.read(notificationNotifierProvider.notifier).updateNotification(
                  notification.id,
                  titleController.text.trim(),
                  messageController.text.trim(),
                );
              }
              if (context.mounted) Navigator.pop(ctx);
            },
            child: const Text("Save"),
          ),
        ],
      ),
    );
  }
}
