const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");

const prisma = new PrismaClient();

// ─── Helper Functions ──────────────────────────────────────────────────────
const hashPassword = async (password) => bcrypt.hash(password, 12);

const randomBetween = (min, max) =>
  Math.floor(Math.random() * (max - min + 1)) + min;

const randomElement = (arr) => arr[Math.floor(Math.random() * arr.length)];

const randomDecimal = (min, max) =>
  parseFloat((Math.random() * (max - min) + min).toFixed(2));

const randomDate = (start, end) =>
  new Date(
    start.getTime() + Math.random() * (end.getTime() - start.getTime())
  );

// ─── Seed Data ─────────────────────────────────────────────────────────────

const CITIES = [
  "New York, NY",
  "Los Angeles, CA",
  "Chicago, IL",
  "Houston, TX",
  "Phoenix, AZ",
  "Philadelphia, PA",
  "San Antonio, TX",
  "San Diego, CA",
  "Dallas, TX",
  "San Jose, CA",
];

// Coordinates matching each city above (index-aligned)
const CITY_COORDS = [
  { latitude: 40.71, longitude: -74.01 },
  { latitude: 34.05, longitude: -118.24 },
  { latitude: 41.88, longitude: -87.63 },
  { latitude: 29.76, longitude: -95.37 },
  { latitude: 33.45, longitude: -112.07 },
  { latitude: 39.95, longitude: -75.17 },
  { latitude: 29.42, longitude: -98.49 },
  { latitude: 32.72, longitude: -117.16 },
  { latitude: 32.78, longitude: -96.80 },
  { latitude: 37.34, longitude: -121.89 },
];

const AGENCIES = [
  "USDA Organic",
  "Oregon Tilth",
  "CCOF Certification Services",
  "Quality Assurance International",
  "Ecocert",
  "Demeter USA",
  "Naturally Grown",
  "Certified Naturally Grown",
];

const FARM_NAMES = [
  "Green Roots Farm",
  "Urban Harvest Co.",
  "City Sprouts Garden",
  "Metro Greens",
  "Sunrise Urban Farm",
  "Rooftop Roots",
  "Community Blooms",
  "EcoYield Gardens",
  "FreshCity Farms",
  "GreenSpace Urban",
];

const PRODUCE_NAMES = {
  VEGETABLES: [
    "Organic Tomatoes",
    "Baby Spinach",
    "Kale Bunch",
    "Cherry Tomatoes",
    "Sweet Peppers",
    "Zucchini",
    "Broccoli Crown",
    "Romaine Lettuce",
    "Cucumber",
    "Carrots",
    "Beets",
    "Swiss Chard",
    "Arugula",
    "Collard Greens",
    "Radishes",
    "Green Onions",
    "Snap Peas",
    "Brussels Sprouts",
    "Butternut Squash",
    "Sweet Corn",
  ],
  FRUITS: [
    "Strawberries",
    "Blueberries",
    "Raspberries",
    "Blackberries",
    "Watermelon",
    "Cantaloupe",
    "Honeydew Melon",
    "Peaches",
    "Plums",
    "Apricots",
  ],
  HERBS: [
    "Fresh Basil",
    "Organic Mint",
    "Rosemary",
    "Thyme",
    "Cilantro",
    "Parsley",
    "Dill",
    "Oregano",
    "Sage",
    "Lemongrass",
  ],
  SEEDS: [
    "Heirloom Tomato Seeds",
    "Wildflower Seed Mix",
    "Sunflower Seeds",
    "Pumpkin Seeds",
    "Herb Garden Seed Kit",
    "Microgreens Starter Pack",
    "Lettuce Mix Seeds",
    "Pepper Seed Variety Pack",
    "Cucumber Seeds",
    "Squash Seeds",
  ],
  TOOLS: [
    "Garden Trowel",
    "Pruning Shears",
    "Watering Can",
    "Soil pH Tester",
    "Compost Bin",
    "Raised Bed Kit",
    "Plant Markers",
    "Garden Gloves",
    "Hand Cultivator",
    "Seed Starting Tray",
  ],
  FERTILIZERS: [
    "Organic Compost Mix",
    "Worm Castings",
    "Fish Emulsion",
    "Kelp Meal",
    "Blood Meal",
    "Bone Meal",
    "Mycorrhizal Inoculant",
    "Liquid Seaweed",
    "Bat Guano",
    "Biochar Blend",
  ],
};

const PRODUCE_DESCRIPTIONS = [
  "Freshly harvested from our certified organic farm, grown without synthetic pesticides.",
  "Locally grown using sustainable farming techniques. Rich in nutrients and flavor.",
  "Hand-picked at peak ripeness. Perfect for home cooking and salads.",
  "Grown with love using regenerative agriculture practices.",
  "100% organic, non-GMO. Harvested daily for maximum freshness.",
  "Urban farm fresh. Supports local sustainable agriculture.",
  "Certified organic produce grown in nutrient-rich soil.",
  "Small-batch grown for superior taste and quality.",
];

const POST_TITLES = [
  "Best practices for companion planting in small spaces",
  "How to start composting in your urban apartment",
  "Water conservation techniques for rooftop gardens",
  "Fighting common pests organically",
  "Growing tomatoes on your balcony — a complete guide",
  "Why vertical farming is the future of urban food production",
  "My first year of urban farming — lessons learned",
  "Top 10 herbs to grow indoors year-round",
  "How I turned my rooftop into a productive vegetable garden",
  "Soil health 101 for urban gardeners",
  "Seasonal planting guide for city gardeners",
  "Community gardens: building connections through growing food",
  "Rainwater harvesting for sustainable urban farming",
  "The benefits of growing your own food in the city",
  "Natural fertilizers you can make at home",
];

const TAGS_POOL = [
  "organic",
  "composting",
  "urban-farming",
  "sustainability",
  "vegetables",
  "herbs",
  "balcony-garden",
  "rooftop-farm",
  "water-saving",
  "companion-planting",
  "pest-control",
  "soil-health",
  "vertical-farming",
  "community",
  "beginners",
  "seeds",
  "harvest",
  "eco-friendly",
];

const GROWTH_STAGES = [
  "Germination",
  "Seedling",
  "Vegetative",
  "Flowering",
  "Fruiting",
  "Harvest Ready",
  "Post-Harvest",
];

const PLANT_NAMES = [
  "Cherry Tomato Plant",
  "Basil Cluster",
  "Strawberry Patch",
  "Lettuce Row",
  "Cucumber Vine",
  "Pepper Plant",
  "Zucchini Hill",
  "Herb Garden",
  "Sunflower Stalk",
  "Kale Bed",
];

// ─── Main Seeder ───────────────────────────────────────────────────────────

async function main() {
  console.log("🌱 Starting database seed...\n");

  // ── Clean existing data ──────────────────────────────────────────────────
  console.log("🧹 Cleaning existing data...");
  await prisma.plantHealthLog.deleteMany();
  await prisma.plantTracking.deleteMany();
  await prisma.comment.deleteMany();
  await prisma.communityPost.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.rentalBooking.deleteMany();
  await prisma.rentalSpace.deleteMany();
  await prisma.produce.deleteMany();
  await prisma.sustainabilityCert.deleteMany();
  await prisma.vendorProfile.deleteMany();
  await prisma.user.deleteMany();
  console.log("✅ Existing data cleared\n");

  // ── Create Admin ─────────────────────────────────────────────────────────
  console.log("👤 Creating admin user...");
  const admin = await prisma.user.create({
    data: {
      name: "Platform Admin",
      email: "admin@urbanfarming.com",
      password: await hashPassword("Admin@123456"),
      role: "ADMIN",
      status: "ACTIVE",
    },
  });
  console.log(`   ✅ Admin: ${admin.email}`);

  // ── Create 10 Vendors ─────────────────────────────────────────────────────
  console.log("\n🌾 Creating vendor users...");
  const vendorUsers = [];

  for (let i = 0; i < 10; i++) {
    const city = CITIES[i];
    const farmName = FARM_NAMES[i];

    // Create user first
    const user = await prisma.user.create({
      data: {
        name: `Vendor ${i + 1} - ${farmName.split(" ")[0]}`,
        email: `vendor${i + 1}@urbanfarming.com`,
        password: await hashPassword("Vendor@123456"),
        role: "VENDOR",
        status: "ACTIVE",
      },
    });

    // Create vendor profile separately (no lat/lng on VendorProfile)
    const vendorProfile = await prisma.vendorProfile.create({
      data: {
        userId: user.id,
        farmName,
        farmDescription: `${farmName} is a certified organic urban farm located in ${city}. We specialize in growing fresh, sustainable produce for our community using eco-friendly methods.`,
        farmLocation: city,
        farmSize: randomDecimal(200, 5000),
        contactPhone: `+1-555-0${randomBetween(100, 999)}-${randomBetween(1000, 9999)}`,
        certificationStatus: i < 8 ? "APPROVED" : "PENDING",
        isApproved: i < 8,
      },
    });

    vendorUsers.push({ ...user, vendorProfile });
    console.log(
      `   ✅ Vendor: ${user.email} | Farm: ${farmName} | Approved: ${i < 8}`
    );
  }

  // ── Create Sustainability Certifications ──────────────────────────────────
  console.log("\n📜 Creating sustainability certifications...");
  for (const vendor of vendorUsers) {
    if (!vendor.vendorProfile) continue;

    const certStatus = vendor.vendorProfile.isApproved ? "APPROVED" : "PENDING";
    const certDate = randomDate(new Date("2022-01-01"), new Date("2024-01-01"));
    const expiryDate = new Date(certDate);
    expiryDate.setFullYear(expiryDate.getFullYear() + 3);

    await prisma.sustainabilityCert.create({
      data: {
        vendorId: vendor.vendorProfile.id,
        certifyingAgency: randomElement(AGENCIES),
        certificationNumber: `CERT-${randomBetween(10000, 99999)}-${new Date().getFullYear()}`,
        certificationDate: certDate,
        expiryDate,
        status: certStatus,
        documentUrl: `https://certifications.urbanfarming.com/cert-${randomBetween(1000, 9999)}.pdf`,
        adminNotes:
          certStatus === "APPROVED"
            ? "All documentation verified and approved."
            : null,
      },
    });
  }
  console.log("   ✅ Certifications created for all vendors");

  // ── Create 100 Produce Listings ───────────────────────────────────────────
  console.log("\n🥦 Creating 100 produce listings...");
  const categories = Object.keys(PRODUCE_NAMES);
  const allProduce = [];
  let produceCount = 0;

  // Only approved vendors can list produce
  const approvedVendors = vendorUsers.filter(
    (v) => v.vendorProfile?.isApproved
  );

  // Distribute evenly: 8 approved vendors × ~12-13 items = 100
  const itemsPerVendor = Math.ceil(100 / approvedVendors.length);

  for (const vendor of approvedVendors) {
    const remaining = 100 - produceCount;
    if (remaining <= 0) break;

    const itemsForThisVendor = Math.min(itemsPerVendor, remaining);

    for (let j = 0; j < itemsForThisVendor; j++) {
      const category = randomElement(categories);
      const nameList = PRODUCE_NAMES[category];
      const produceName = randomElement(nameList);

      const harvestDate = randomDate(
        new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
        new Date()
      );
      const expiryDate = new Date(harvestDate);
      expiryDate.setDate(expiryDate.getDate() + randomBetween(7, 30));

      const produce = await prisma.produce.create({
        data: {
          vendorId: vendor.vendorProfile.id,
          name: produceName,
          description: randomElement(PRODUCE_DESCRIPTIONS),
          price: randomDecimal(1.99, 49.99),
          category,
          certificationStatus: "APPROVED",
          availableQuantity: randomBetween(5, 200),
          unit: ["SEEDS", "TOOLS", "FERTILIZERS"].includes(category)
            ? "piece"
            : randomElement(["kg", "bunch", "box", "lb"]),
          isActive: true,
          harvestDate,
          expiryDate,
          imageUrl: `https://images.urbanfarming.com/produce/${produceName
            .toLowerCase()
            .replace(/\s+/g, "-")}-${randomBetween(1, 10)}.jpg`,
        },
      });

      allProduce.push(produce);
      produceCount++;
    }
  }
  console.log(`   ✅ Created ${produceCount} produce listings`);

  // ── Create Rental Spaces ──────────────────────────────────────────────────
  console.log("\n🏡 Creating rental spaces...");
  const rentalSpaces = [];

  for (let i = 0; i < approvedVendors.length; i++) {
    const vendor = approvedVendors[i];
    // Use index-aligned coords for the city
    const coords = CITY_COORDS[vendorUsers.indexOf(vendor)] || {
      latitude: randomDecimal(25, 48),
      longitude: randomDecimal(-122, -71),
    };

    const spacesCount = randomBetween(2, 4);

    for (let k = 0; k < spacesCount; k++) {
      const space = await prisma.rentalSpace.create({
        data: {
          vendorId: vendor.vendorProfile.id,
          location: vendor.vendorProfile.farmLocation,
          description: `A beautiful plot in ${vendor.vendorProfile.farmLocation}. Perfect for growing vegetables and herbs. Includes water access and compost bin.`,
          size: randomDecimal(10, 500),
          sizeUnit: "sqm",
          pricePerMonth: randomDecimal(50, 500),
          availability: randomElement([
            "AVAILABLE",
            "AVAILABLE",
            "RENTED",
          ]),
          amenities: randomElement([
            ["Water Access", "Composting Station", "Tool Storage"],
            ["Irrigation System", "Shade Net", "Raised Beds"],
            ["Greenhouse Access", "Soil Testing", "Pest Control"],
            ["Water Access", "Raised Beds", "Community Area"],
          ]),
          // latitude and longitude belong on RentalSpace ✅
          latitude: coords.latitude,
          longitude: coords.longitude,
          imageUrl: `https://images.urbanfarming.com/spaces/plot-${randomBetween(1, 20)}.jpg`,
        },
      });
      rentalSpaces.push(space);
    }
  }
  console.log(`   ✅ Created ${rentalSpaces.length} rental spaces`);

  // ── Create 15 Customer Users ──────────────────────────────────────────────
  console.log("\n👥 Creating customer users...");
  const customers = [];

  for (let i = 0; i < 15; i++) {
    const customer = await prisma.user.create({
      data: {
        name: `Customer User ${i + 1}`,
        email: `customer${i + 1}@example.com`,
        password: await hashPassword("Customer@123456"),
        role: "CUSTOMER",
        status: "ACTIVE",
      },
    });
    customers.push(customer);
  }
  console.log(`   ✅ Created ${customers.length} customer users`);

  // ── Create Orders ─────────────────────────────────────────────────────────
  console.log("\n🛒 Creating sample orders...");
  const orderStatuses = [
    "DELIVERED",
    "DELIVERED",
    "DELIVERED",
    "CONFIRMED",
    "PENDING",
    "SHIPPED",
    "CANCELLED",
  ];

  let ordersCreated = 0;

  for (const customer of customers.slice(0, 10)) {
    const numOrders = randomBetween(1, 3);

    for (let o = 0; o < numOrders; o++) {
      // Pick 1-3 random produce items
      const shuffled = [...allProduce].sort(() => 0.5 - Math.random());
      const selectedProduce = shuffled.slice(0, randomBetween(1, 3));

      const orderItems = selectedProduce.map((p) => {
        const quantity = randomBetween(1, 5);
        const unitPrice = parseFloat(p.price);
        return {
          produceId: p.id,
          quantity,
          unitPrice,
          totalPrice: parseFloat((unitPrice * quantity).toFixed(2)),
        };
      });

      const totalAmount = parseFloat(
        orderItems.reduce((sum, i) => sum + i.totalPrice, 0).toFixed(2)
      );

      await prisma.order.create({
        data: {
          userId: customer.id,
          totalAmount,
          status: randomElement(orderStatuses),
          orderDate: randomDate(new Date("2024-01-01"), new Date()),
          orderItems: { create: orderItems },
        },
      });

      ordersCreated++;
    }
  }
  console.log(`   ✅ Created ${ordersCreated} orders`);

  // ── Create Rental Bookings ─────────────────────────────────────────────────
  console.log("\n📅 Creating rental bookings...");
  const availableSpaces = rentalSpaces.filter(
    (s) => s.availability === "AVAILABLE"
  );

  let bookingsCreated = 0;

  for (const customer of customers.slice(0, 8)) {
    if (availableSpaces.length === 0) break;

    const space = randomElement(availableSpaces);
    const startDate = randomDate(new Date(), new Date("2025-06-01"));
    const endDate = new Date(startDate);
    endDate.setMonth(endDate.getMonth() + randomBetween(1, 6));

    const months = Math.max(
      1,
      (endDate.getFullYear() - startDate.getFullYear()) * 12 +
        (endDate.getMonth() - startDate.getMonth())
    );

    const totalPrice = parseFloat(
      (parseFloat(space.pricePerMonth) * months).toFixed(2)
    );

    await prisma.rentalBooking.create({
      data: {
        userId: customer.id,
        spaceId: space.id,
        startDate,
        endDate,
        totalPrice,
        status: randomElement(["PENDING", "CONFIRMED", "CONFIRMED"]),
        notes: "Looking forward to growing organic vegetables here!",
      },
    });

    bookingsCreated++;
  }
  console.log(`   ✅ Created ${bookingsCreated} rental bookings`);

  // ── Create Community Posts ────────────────────────────────────────────────
  console.log("\n📝 Creating community posts...");
  const allUsers = [admin, ...vendorUsers, ...customers];
  const createdPosts = [];

  for (let i = 0; i < POST_TITLES.length; i++) {
    const author = randomElement(allUsers);
    const numTags = randomBetween(2, 5);
    const selectedTags = [...TAGS_POOL]
      .sort(() => 0.5 - Math.random())
      .slice(0, numTags);

    const post = await prisma.communityPost.create({
      data: {
        userId: author.id,
        title: POST_TITLES[i],
        postContent: `This is a detailed community discussion about "${POST_TITLES[i]}".

Urban farming presents incredible opportunities for communities to reconnect with nature and sustainable food production. Whether you're a beginner or an experienced gardener, there's always something new to learn.

Key points to consider:
1. Start with easy-to-grow plants like herbs and leafy greens
2. Make use of vertical space to maximize your growing area
3. Composting is essential for healthy soil
4. Connect with your local urban farming community for support
5. Document your progress and share your learnings

Remember: Every expert was once a beginner. Happy growing! 🌱`,
        tags: selectedTags,
        likesCount: randomBetween(0, 150),
        isApproved: true,
        postDate: randomDate(new Date("2024-01-01"), new Date()),
      },
    });

    createdPosts.push(post);
  }
  console.log(`   ✅ Created ${createdPosts.length} community posts`);

  // ── Create Comments ───────────────────────────────────────────────────────
  console.log("\n💬 Creating post comments...");
  const sampleComments = [
    "Great tips! This really helped me with my rooftop garden.",
    "I've been doing this for years and completely agree with your approach.",
    "Would love to know more about pest control using natural methods.",
    "Just started my urban farming journey — this is super helpful!",
    "Have you tried companion planting alongside these techniques?",
    "Amazing post! The community here is so supportive.",
    "Thanks for sharing! I'll try this with my balcony herbs.",
    "This changed how I think about urban gardening completely.",
  ];

  let commentsCreated = 0;

  for (const post of createdPosts) {
    const numComments = randomBetween(1, 5);
    for (let c = 0; c < numComments; c++) {
      const commenter = randomElement(allUsers);
      await prisma.comment.create({
        data: {
          postId: post.id,
          content: randomElement(sampleComments),
          authorId: commenter.id,
          createdAt: randomDate(new Date(post.postDate), new Date()),
        },
      });
      commentsCreated++;
    }
  }
  console.log(`   ✅ Created ${commentsCreated} comments`);

  // ── Create Plant Trackings ────────────────────────────────────────────────
  console.log("\n🌿 Creating plant trackings...");
  let trackingsCreated = 0;

  for (const customer of customers.slice(0, 8)) {
    const numPlants = randomBetween(2, 5);

    for (let p = 0; p < numPlants; p++) {
      const plantingDate = randomDate(
        new Date("2024-01-01"),
        new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
      );
      const expectedHarvest = new Date(plantingDate);
      expectedHarvest.setDate(
        expectedHarvest.getDate() + randomBetween(60, 180)
      );

      const healthStatus = randomElement([
        "EXCELLENT",
        "EXCELLENT",
        "GOOD",
        "GOOD",
        "FAIR",
      ]);

      const tracking = await prisma.plantTracking.create({
        data: {
          userId: customer.id,
          plantName: randomElement(PLANT_NAMES),
          plantSpecies: randomElement([
            "Solanum lycopersicum",
            "Ocimum basilicum",
            "Lactuca sativa",
            "Cucumis sativus",
            "Capsicum annuum",
            null,
          ]),
          plantingDate,
          expectedHarvest,
          healthStatus,
          growthStage: randomElement(GROWTH_STAGES),
          notes: `Plant is doing ${healthStatus.toLowerCase()}. Regular watering and monitoring in progress.`,
          imageUrl: `https://images.urbanfarming.com/plants/plant-${randomBetween(1, 20)}.jpg`,
        },
      });

      // Add 2-4 health logs per tracking
      const numLogs = randomBetween(2, 4);
      for (let l = 0; l < numLogs; l++) {
        const logDate = randomDate(plantingDate, new Date());
        await prisma.plantHealthLog.create({
          data: {
            trackingId: tracking.id,
            healthStatus: randomElement([
              "EXCELLENT",
              "GOOD",
              "GOOD",
              "FAIR",
              "POOR",
            ]),
            description: randomElement([
              "Looking healthy with good leaf color and strong stems.",
              "Noticed some yellowing on lower leaves. Adjusted watering schedule.",
              "Excellent growth this week. Fertilized with organic compost.",
              "Signs of aphids detected. Applied neem oil spray.",
              "Recovered well after heat stress. Back to normal growth.",
              "Flowering has begun! On track for expected harvest.",
            ]),
            recordedAt: logDate,
          },
        });
      }

      trackingsCreated++;
    }
  }
  console.log(
    `   ✅ Created ${trackingsCreated} plant trackings with health logs`
  );

  // ─── Final Summary ──────────────────────────────────────────────────────
  console.log("\n═══════════════════════════════════════════════════════");
  console.log("🎉 Database seeding completed successfully!");
  console.log("═══════════════════════════════════════════════════════");
  console.log("📊 Seed Summary:");
  console.log(`   👤 Admin users:           1`);
  console.log(
    `   🌾 Vendor users:          ${vendorUsers.length} (8 approved, 2 pending)`
  );
  console.log(`   👥 Customer users:        ${customers.length}`);
  console.log(`   📜 Certifications:        ${vendorUsers.length}`);
  console.log(`   🥦 Produce listings:      ${produceCount}`);
  console.log(`   🏡 Rental spaces:         ${rentalSpaces.length}`);
  console.log(`   🛒 Orders:                ${ordersCreated}`);
  console.log(`   📅 Rental bookings:       ${bookingsCreated}`);
  console.log(`   📝 Community posts:       ${createdPosts.length}`);
  console.log(`   💬 Comments:              ${commentsCreated}`);
  console.log(`   🌿 Plant trackings:       ${trackingsCreated}`);
  console.log("═══════════════════════════════════════════════════════");
  console.log("\n🔑 Test Credentials:");
  console.log("   Admin:    admin@urbanfarming.com     / Admin@123456");
  console.log("   Vendor:   vendor1@urbanfarming.com  / Vendor@123456");
  console.log("   Customer: customer1@example.com     / Customer@123456");
  console.log("═══════════════════════════════════════════════════════\n");
}

main()
  .catch((error) => {
    console.error("❌ Seeding failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });