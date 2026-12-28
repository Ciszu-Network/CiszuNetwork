#!/usr/bin/env bash
# Entorno Android de MuzicMania Mobile (Fedora / CI Linux).
# Sobrescribe con variables propias si tu SDK/JDK viven en otra ruta.
export JAVA_HOME="${JAVA_HOME_MOBILE:-${JAVA_HOME:-$HOME/.local/share/jdk-17}}"
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Android/Sdk}"
export ANDROID_SDK_ROOT="${ANDROID_SDK_ROOT:-$ANDROID_HOME}"
export NDK_HOME="${NDK_HOME:-$ANDROID_HOME/ndk/27.2.12479018}"
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"
export CI=true
