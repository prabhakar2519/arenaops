import { spawnSync } from 'node:child_process';
import { mkdirSync, copyFileSync, existsSync } from 'node:fs';

// Prefer the installed Java 21 runtime over the machine's default Java 17.
// An explicit Android override supports other workstations and SDK bundles.
const installedJava21 = '/usr/lib/jvm/java-21-openjdk-amd64';
const javaHome = process.env.ARENA_ANDROID_JAVA_HOME
  || (existsSync(`${installedJava21}/bin/java`) ? installedJava21 : process.env.JAVA_HOME);
const buildEnv = { ...process.env, ...(javaHome ? { JAVA_HOME: javaHome } : {}) };
if (javaHome && !existsSync(`${javaHome}/bin/javac`)) {
  console.error(`Android build requires a full JDK 21. Java selected: ${javaHome}; bin/javac is missing.`);
  process.exit(1);
}

const result = spawnSync('./gradlew', ['--no-daemon', 'assembleDebug'], { cwd: 'android', stdio: 'inherit', env: buildEnv });
if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status ?? 1);
const apk = 'android/app/build/outputs/apk/debug/app-debug.apk';
if (!existsSync(apk)) throw new Error(`Missing APK: ${apk}`);
mkdirSync('artifacts', { recursive: true });
copyFileSync(apk, 'artifacts/arenaops-sit-debug.apk');
console.log('APK: artifacts/arenaops-sit-debug.apk');
