#!/bin/bash

echo "🔧 COMPLETE FIX FOR VOSK ERROR"
echo "================================"
echo ""

# Step 1: Kill everything
echo "1️⃣ Killing all processes..."
killall -9 node 2>/dev/null || true
killall -9 Xcode 2>/dev/null || true
pkill -9 -f metro 2>/dev/null || true
sleep 2

# Step 2: Clean everything
echo "2️⃣ Cleaning build artifacts..."
rm -rf ios/build
rm -rf ~/Library/Developer/Xcode/DerivedData/RobotTracker-*
rm -rf $TMPDIR/metro-*
rm -rf $TMPDIR/haste-*

# Step 3: Start Metro
echo "3️⃣ Starting Metro..."
npx react-native start --reset-cache &
METRO_PID=$!
echo "Metro started with PID: $METRO_PID"

# Wait for Metro to be ready
echo "⏳ Waiting for Metro to start..."
sleep 10

echo ""
echo "✅ SETUP COMPLETE!"
echo ""
echo "📱 NOW DO THIS IN XCODE:"
echo "1. Open: ios/RobotTracker.xcworkspace"
echo "2. Click 'RobotTracker' (top left) → Edit Scheme"
echo "3. Select 'Run' → Build Configuration → Change to 'Debug'"
echo "4. Close the scheme editor"
echo "5. Product → Clean Build Folder (Shift+Cmd+K)"
echo "6. DELETE the app from your iPhone"
echo "7. Product → Run (Cmd+R)"
echo ""
echo "🎯 The app will now load fresh code from Metro!"
echo "   Watch this terminal - you should see 'BUNDLE ./index.js'"
echo ""
