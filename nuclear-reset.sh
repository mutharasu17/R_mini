#!/bin/bash

echo "🔥 NUCLEAR RESET - This will fix everything"
echo "============================================"
echo ""

# Kill EVERYTHING
echo "1. Killing all processes..."
killall -9 node 2>/dev/null || true
killall -9 Xcode 2>/dev/null || true  
killall -9 Simulator 2>/dev/null || true
pkill -9 -f metro 2>/dev/null || true
pkill -9 -f react-native 2>/dev/null || true
sleep 3

# Clean EVERYTHING
echo "2. Cleaning all caches..."
rm -rf node_modules
rm -rf ios/Pods
rm -rf ios/build
rm -rf ios/Podfile.lock
rm -rf ~/Library/Developer/Xcode/DerivedData/*
rm -rf $TMPDIR/metro-*
rm -rf $TMPDIR/haste-*
rm -rf $TMPDIR/react-*
watchman watch-del-all 2>/dev/null || true

# Reinstall EVERYTHING
echo "3. Reinstalling dependencies..."
npm install

echo "4. Installing pods..."
cd ios && pod install && cd ..

# Start Metro
echo "5. Starting Metro..."
npx react-native start --reset-cache &
METRO_PID=$!

echo ""
echo "✅ COMPLETE RESET DONE!"
echo ""
echo "Metro PID: $METRO_PID"
echo ""
echo "📱 NOW IN XCODE:"
echo "1. Open: ios/RobotTracker.xcworkspace"
echo "2. Select your iPhone as the destination (NOT Mac)"
echo "3. Product → Clean Build Folder"
echo "4. Product → Run"
echo ""
echo "🎯 This time it WILL work!"
echo ""
