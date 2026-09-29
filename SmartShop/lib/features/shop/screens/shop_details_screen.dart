import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:easy_localization/easy_localization.dart';
import '../../../models/shop_model.dart';
import '../../category/riverpod/category_notifier.dart';
import '../../product/riverpod/product_notifier.dart';
import '../../../core/riverpod/settings_notifier.dart';
import '../../../widgets/product_card.dart';

class ShopDetailsScreen extends ConsumerStatefulWidget {
  final ShopModel shop;

  const ShopDetailsScreen({super.key, required this.shop});

  @override
  ConsumerState<ShopDetailsScreen> createState() => _ShopDetailsScreenState();
}

class _ShopDetailsScreenState extends ConsumerState<ShopDetailsScreen> {
  String? _selectedCategoryId;

  @override
  Widget build(BuildContext context) {
    final settings = ref.watch(settingsProvider);
    final primaryColor = settings.primaryColor;
    final shop = widget.shop;

    // Use product list to filter categories available in this shop
    final productState = ref.watch(productNotifierProvider);
    final allShopProducts = productState.featuredProducts.where((p) => p.shopId == shop.id).toList();
    
    // We only want categories that have products in this shop
    final categoryIdsInShop = allShopProducts.map((p) => p.categoryId).toSet();
    final categories = ref.watch(categoryNotifierProvider).value?.where((c) => categoryIdsInShop.contains(c.id)).toList() ?? [];

    final displayProducts = _selectedCategoryId == null 
        ? allShopProducts 
        : allShopProducts.where((p) => p.categoryId == _selectedCategoryId).toList();

    return Scaffold(
      body: CustomScrollView(
        slivers: [
          // Shop Cover Header
          SliverAppBar(
            expandedHeight: 220.0,
            pinned: true,
            backgroundColor: primaryColor,
            iconTheme: const IconThemeData(color: Colors.white),
            flexibleSpace: FlexibleSpaceBar(
              title: Text(
                shop.name,
                style: const TextStyle(
                  fontWeight: FontWeight.w900, 
                  color: Colors.white,
                  shadows: [Shadow(color: Colors.black87, blurRadius: 10, offset: Offset(0, 2))],
                ),
              ),
              background: Hero(
                tag: 'shop_image_${shop.id}',
                child: Container(
                  decoration: BoxDecoration(
                    image: shop.imageUrl != null && shop.imageUrl!.isNotEmpty && shop.imageUrl!.startsWith('http')
                        ? DecorationImage(
                            image: NetworkImage(shop.imageUrl!),
                            fit: BoxFit.cover,
                          )
                        : const DecorationImage(
                            image: AssetImage('assets/images/promo_banner.png'),
                            fit: BoxFit.cover,
                          ),
                  ),
                  child: Stack(
                    children: [
                      Container(
                        decoration: BoxDecoration(
                          gradient: LinearGradient(
                            colors: [
                              Colors.black.withValues(alpha: 0.8), 
                              Colors.black.withValues(alpha: 0.2), 
                              Colors.black.withValues(alpha: 0.85)
                            ],
                            begin: Alignment.topCenter,
                            end: Alignment.bottomCenter,
                          ),
                        ),
                      ),
                      if (shop.imageUrl == null || shop.imageUrl!.isEmpty || !shop.imageUrl!.startsWith('http'))
                        Center(
                          child: Column(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              Container(
                                padding: const EdgeInsets.all(16),
                                decoration: BoxDecoration(
                                  color: Colors.white.withValues(alpha: 0.15),
                                  shape: BoxShape.circle,
                                  border: Border.all(color: Colors.white24, width: 2),
                                ),
                                child: const Icon(Icons.storefront_rounded, size: 55, color: Colors.white),
                              ),
                            ],
                          ),
                        ),
                    ],
                  ),
                ),
              ),
            ),
          ),

          // Shop Info Details
          SliverToBoxAdapter(
            child: Padding(
              padding: const EdgeInsets.all(16.0),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      const Icon(Icons.star_rounded, color: Colors.orange, size: 20),
                      const SizedBox(width: 4),
                      const Text("4.8 (120+ ratings)", style: TextStyle(fontWeight: FontWeight.bold)),
                      const Spacer(),
                      if (shop.isOnlineOrderEnabled)
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                          decoration: BoxDecoration(color: Colors.green.withValues(alpha: 0.1), borderRadius: BorderRadius.circular(10)),
                          child: const Text("Accepting Orders", style: TextStyle(color: Colors.green, fontWeight: FontWeight.bold, fontSize: 12)),
                        )
                    ],
                  ),
                  const SizedBox(height: 12),
                  Row(
                    children: [
                      Icon(Icons.location_on, color: Colors.grey[600], size: 16),
                      const SizedBox(width: 4),
                      Expanded(child: Text(shop.address.isNotEmpty ? shop.address : "Kumarkhali, Kushtia, Bangladesh", style: TextStyle(color: Colors.grey[600]))),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      Icon(Icons.delivery_dining, color: primaryColor, size: 16),
                      const SizedBox(width: 4),
                      Text("Delivery inside Dhaka & Nationwide", style: TextStyle(color: primaryColor, fontWeight: FontWeight.bold)),
                    ],
                  ),
                  const SizedBox(height: 16),
                  const Divider(),
                ],
              ),
            ),
          ),

          // Menu Categories
          if (categories.isNotEmpty)
            SliverToBoxAdapter(
              child: SizedBox(
                height: 40,
                child: ListView.builder(
                  scrollDirection: Axis.horizontal,
                  padding: const EdgeInsets.symmetric(horizontal: 16),
                  itemCount: categories.length + 1,
                  itemBuilder: (context, index) {
                    if (index == 0) {
                      return _buildCategoryTab("All", null, primaryColor);
                    }
                    final cat = categories[index - 1];
                    return _buildCategoryTab(cat.name, cat.id, primaryColor);
                  },
                ),
              ),
            ),
          
          if (categories.isNotEmpty)
            const SliverToBoxAdapter(child: SizedBox(height: 16)),

          // Products Grid
          SliverPadding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            sliver: displayProducts.isEmpty
                ? SliverToBoxAdapter(
                    child: Center(
                      child: Padding(
                        padding: const EdgeInsets.all(40.0),
                        child: Column(
                          children: [
                            Icon(Icons.inventory_2_outlined, size: 64, color: Colors.grey[400]),
                            const SizedBox(height: 16),
                            Text("no_products".tr(), style: TextStyle(color: Colors.grey[600], fontWeight: FontWeight.w600)),
                          ],
                        ),
                      ),
                    ),
                  )
                : SliverGrid(
                    gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                      crossAxisCount: 2,
                      childAspectRatio: 0.78,
                      crossAxisSpacing: 10,
                      mainAxisSpacing: 10,
                    ),
                    delegate: SliverChildBuilderDelegate(
                      (context, index) {
                        return ProductCard(product: displayProducts[index]);
                      },
                      childCount: displayProducts.length,
                    ),
                  ),
          ),
          
          const SliverToBoxAdapter(child: SizedBox(height: 100)), // Bottom padding
        ],
      ),
    );
  }

  Widget _buildCategoryTab(String title, String? id, Color primaryColor) {
    final isSelected = _selectedCategoryId == id;
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return GestureDetector(
      onTap: () {
        setState(() {
          _selectedCategoryId = id;
        });
      },
      child: Container(
        margin: const EdgeInsets.only(right: 8),
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
        decoration: BoxDecoration(
          color: isSelected ? primaryColor : (isDark ? const Color(0xFF1E293B) : Colors.grey[200]),
          borderRadius: BorderRadius.circular(20),
          border: Border.all(
            color: isSelected ? primaryColor : (isDark ? const Color(0xFF334155) : Colors.transparent),
          ),
        ),
        child: Center(
          child: Text(
            title,
            style: TextStyle(
              color: isSelected ? Colors.white : (isDark ? Colors.white70 : Colors.black87),
              fontWeight: FontWeight.bold,
            ),
          ),
        ),
      ),
    );
  }
}
