package com.allion240.os;

import android.Manifest;
import android.app.ActivityManager;
import android.bluetooth.BluetoothAdapter;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.drawable.Drawable;
import android.location.GnssStatus;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.media.AudioManager;
import android.media.audiofx.AudioEffect;
import android.net.Uri;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.os.StatFs;
import android.provider.Settings;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.util.Base64;
import android.view.KeyEvent;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;

@SuppressWarnings({"deprecation", "MissingPermission"})
@CapacitorPlugin(name = "CarHardware")
public class CarHardwarePlugin extends Plugin {
    private LocationManager locationManager;
    private boolean gpsRunning = false;
    private Location lastValidLocation = null;
    private int satellitesUsed = 0;
    private int satellitesInView = 0;
    private int gnssConstellations = 1;
    private GnssStatus.Callback gnssCallback = null;

    private double kalmanEstimate = 0.0;
    private double kalmanErrorCov = 1.0;

    private SpeechRecognizer speechRecognizer = null;
    private boolean continuousVoice = false;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());

    private double filterSpeedKalman(double measuredKmh) {
        if (measuredKmh <= 0.8) {
            kalmanEstimate = 0.0;
            kalmanErrorCov = 0.5;
            return 0.0;
        }
        double processNoiseQ = 0.28;
        double measurementNoiseR = 0.60;
        double predCov = kalmanErrorCov + processNoiseQ;
        double kGain = predCov / (predCov + measurementNoiseR);
        kalmanEstimate = kalmanEstimate + kGain * (measuredKmh - kalmanEstimate);
        kalmanErrorCov = (1.0 - kGain) * predCov;
        return Math.max(0.0, kalmanEstimate);
    }

    private final LocationListener gpsListener = new LocationListener() {
        @Override
        public void onLocationChanged(Location location) {
            emitLocation(location);
        }
        @Override public void onProviderEnabled(String provider) {}
        @Override public void onProviderDisabled(String provider) {}
        @Override public void onStatusChanged(String provider, int status, Bundle extras) {}
    };

    private void emitLocation(Location loc) {
        if (loc == null) return;
        double speedMs = 0.0;
        if (loc.hasSpeed()) {
            speedMs = Math.max(0.0, (double) loc.getSpeed());
        } else if (lastValidLocation != null) {
            long dtMs = loc.getTime() - lastValidLocation.getTime();
            if (dtMs > 200 && dtMs < 5000) {
                float dist = loc.distanceTo(lastValidLocation);
                if (dist > 0.7f && dist < 250f) {
                    speedMs = dist / (dtMs / 1000.0);
                }
            }
        }
        if (speedMs < 0.35) speedMs = 0.0;

        double rawKmh = speedMs * 3.6;
        double smoothKmh = filterSpeedKalman(rawKmh);

        double distDeltaKm = 0.0;
        if (lastValidLocation != null && loc.getAccuracy() < 65f) {
            float d = loc.distanceTo(lastValidLocation);
            if (d > 1.2f && d < 300f) {
                distDeltaKm = d / 1000.0;
            }
        }
        lastValidLocation = loc;

        JSObject ret = new JSObject();
        ret.put("speedKmh", smoothKmh);
        ret.put("rawSpeedKmh", rawKmh);
        ret.put("hasSpeed", loc.hasSpeed());
        ret.put("lat", loc.getLatitude());
        ret.put("lng", loc.getLongitude());
        ret.put("bearing", loc.hasBearing() ? loc.getBearing() : 0.0);
        ret.put("altitude", loc.hasAltitude() ? loc.getAltitude() : 0.0);
        ret.put("accuracy", loc.getAccuracy());
        ret.put("distDeltaKm", distDeltaKm);
        ret.put("satellitesUsed", satellitesUsed);
        ret.put("satellitesInView", satellitesInView);
        ret.put("constellations", gnssConstellations);
        ret.put("provider", loc.getProvider() != null ? loc.getProvider() : "gnss");
        ret.put("timestamp", loc.getTime());
        notifyListeners("gpsUpdate", ret);
    }

    @PluginMethod
    public void requestAllPermissions(PluginCall call) {
        try {
            if (getActivity() != null) {
                ActivityCompat.requestPermissions(
                    getActivity(),
                    new String[]{
                        Manifest.permission.ACCESS_FINE_LOCATION,
                        Manifest.permission.ACCESS_COARSE_LOCATION,
                        Manifest.permission.RECORD_AUDIO
                    },
                    9240
                );
            }
        } catch (Exception ignored) {}
        call.resolve();
    }

    @PluginMethod
    public void startHardwareGps(PluginCall call) {
        Context ctx = getContext();
        if (ContextCompat.checkSelfPermission(ctx, Manifest.permission.ACCESS_FINE_LOCATION)
                != PackageManager.PERMISSION_GRANTED) {
            JSObject res = new JSObject();
            res.put("started", false);
            res.put("reason", "permission_denied");
            call.resolve(res);
            return;
        }

        mainHandler.post(() -> {
            try {
                if (locationManager == null) {
                    locationManager = (LocationManager) ctx.getSystemService(Context.LOCATION_SERVICE);
                }
                if (locationManager != null) {
                    if (gpsRunning) {
                        locationManager.removeUpdates(gpsListener);
                    }
                    if (locationManager.isProviderEnabled(LocationManager.GPS_PROVIDER)) {
                        locationManager.requestLocationUpdates(
                            LocationManager.GPS_PROVIDER, 100L, 0f, gpsListener, Looper.getMainLooper()
                        );
                        Location last = locationManager.getLastKnownLocation(LocationManager.GPS_PROVIDER);
                        if (last != null) emitLocation(last);
                    }
                    if (locationManager.isProviderEnabled(LocationManager.NETWORK_PROVIDER)) {
                        locationManager.requestLocationUpdates(
                            LocationManager.NETWORK_PROVIDER, 2500L, 5f, gpsListener, Looper.getMainLooper()
                        );
                    }
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N && gnssCallback == null) {
                        gnssCallback = new GnssStatus.Callback() {
                            @Override
                            public void onSatelliteStatusChanged(GnssStatus status) {
                                int total = status.getSatelliteCount();
                                int used = 0;
                                ArrayList<Integer> cTypes = new ArrayList<>();
                                for (int i = 0; i < total; i++) {
                                    if (status.usedInFix(i)) used++;
                                    int c = status.getConstellationType(i);
                                    if (!cTypes.contains(c)) cTypes.add(c);
                                }
                                satellitesInView = total;
                                satellitesUsed = used;
                                gnssConstellations = Math.max(1, cTypes.size());
                            }
                        };
                        locationManager.registerGnssStatusCallback(gnssCallback);
                    }
                    gpsRunning = true;
                }
                JSObject res = new JSObject();
                res.put("started", true);
                call.resolve(res);
            } catch (Exception e) {
                JSObject res = new JSObject();
                res.put("started", false);
                res.put("reason", e.getMessage());
                call.resolve(res);
            }
        });
    }

    private void emitVoiceState(String state, String error) {
        JSObject ev = new JSObject();
        ev.put("state", state);
        if (error != null) ev.put("error", error);
        notifyListeners("voiceState", ev);
    }

    private void emitVoiceResult(String text, boolean isFinal) {
        JSObject ev = new JSObject();
        ev.put("text", text);
        ev.put("isFinal", isFinal);
        notifyListeners("voiceResult", ev);
    }

    private void startRecognizerInternal() {
        Context ctx = getContext();
        if (!SpeechRecognizer.isRecognitionAvailable(ctx)) {
            emitVoiceState("UNAVAILABLE", "Speech recognition unavailable");
            continuousVoice = false;
            return;
        }
        if (ContextCompat.checkSelfPermission(ctx, Manifest.permission.RECORD_AUDIO)
                != PackageManager.PERMISSION_GRANTED) {
            emitVoiceState("NO_PERMISSION", "Microphone permission required");
            continuousVoice = false;
            return;
        }

        try {
            if (speechRecognizer != null) {
                try { speechRecognizer.destroy(); } catch (Exception ignored) {}
                speechRecognizer = null;
            }
            speechRecognizer = SpeechRecognizer.createSpeechRecognizer(ctx);
            speechRecognizer.setRecognitionListener(new RecognitionListener() {
                @Override
                public void onReadyForSpeech(Bundle params) {
                    emitVoiceState(continuousVoice ? "STANDBY" : "LISTENING", null);
                }
                @Override public void onBeginningOfSpeech() { emitVoiceState("LISTENING", null); }
                @Override public void onRmsChanged(float rmsdB) {}
                @Override public void onBufferReceived(byte[] buffer) {}
                @Override public void onEndOfSpeech() {}
                @Override
                public void onError(int error) {
                    if (continuousVoice) {
                        mainHandler.postDelayed(() -> {
                            if (continuousVoice) startRecognizerInternal();
                        }, 900);
                    } else {
                        emitVoiceState("IDLE", "code_" + error);
                    }
                }
                @Override
                public void onResults(Bundle results) {
                    ArrayList<String> matches = results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                    if (matches != null && !matches.isEmpty()) {
                        emitVoiceResult(matches.get(0), true);
                    }
                    if (continuousVoice) {
                        mainHandler.postDelayed(() -> {
                            if (continuousVoice) startRecognizerInternal();
                        }, 700);
                    } else {
                        emitVoiceState("IDLE", null);
                    }
                }
                @Override
                public void onPartialResults(Bundle partialResults) {
                    ArrayList<String> matches = partialResults.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                    if (matches != null && !matches.isEmpty()) {
                        emitVoiceResult(matches.get(0), false);
                    }
                }
                @Override public void onEvent(int eventType, Bundle params) {}
            });

            Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "en-US");
            intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
            intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 3);
            speechRecognizer.startListening(intent);
        } catch (Exception e) {
            emitVoiceState("IDLE", e.getMessage());
        }
    }

    @PluginMethod
    public void startVoiceListening(PluginCall call) {
        boolean cont = call.getBoolean("continuous", false);
        continuousVoice = cont;
        mainHandler.post(this::startRecognizerInternal);
        JSObject ret = new JSObject();
        ret.put("available", SpeechRecognizer.isRecognitionAvailable(getContext()));
        call.resolve(ret);
    }

    @PluginMethod
    public void stopVoiceListening(PluginCall call) {
        continuousVoice = false;
        mainHandler.post(() -> {
            if (speechRecognizer != null) {
                try {
                    speechRecognizer.cancel();
                    speechRecognizer.destroy();
                } catch (Exception ignored) {}
                speechRecognizer = null;
            }
            emitVoiceState("IDLE", null);
        });
        call.resolve();
    }

    @PluginMethod
    public void boostMemory(PluginCall call) {
        try {
            System.gc();
            Runtime.getRuntime().gc();
            ActivityManager am = (ActivityManager) getContext().getSystemService(Context.ACTIVITY_SERVICE);
            ActivityManager.MemoryInfo mi = new ActivityManager.MemoryInfo();
            long availMb = 0;
            if (am != null) {
                am.getMemoryInfo(mi);
                availMb = Math.round(mi.availMem / (1024.0 * 1024.0));
            }
            JSObject ret = new JSObject();
            ret.put("availRamMb", availMb);
            call.resolve(ret);
        } catch (Exception e) {
            call.resolve();
        }
    }

    @PluginMethod
    public void getSystemStats(PluginCall call) {
        Context ctx = getContext();
        JSObject ret = new JSObject();
        try {
            ActivityManager am = (ActivityManager) ctx.getSystemService(Context.ACTIVITY_SERVICE);
            ActivityManager.MemoryInfo mi = new ActivityManager.MemoryInfo();
            if (am != null) {
                am.getMemoryInfo(mi);
                ret.put("totalRamMb", Math.round(mi.totalMem / (1024.0 * 1024.0)));
                ret.put("availRamMb", Math.round(mi.availMem / (1024.0 * 1024.0)));
                ret.put("lowMemory", mi.lowMemory);
            }
            StatFs sf = new StatFs(Environment.getDataDirectory().getPath());
            ret.put("totalStorageGb", Math.round((sf.getTotalBytes() / (1024.0 * 1024.0 * 1024.0)) * 10.0) / 10.0);
            ret.put("availStorageGb", Math.round((sf.getAvailableBytes() / (1024.0 * 1024.0 * 1024.0)) * 10.0) / 10.0);
            ret.put("cpuCores", Runtime.getRuntime().availableProcessors());
            ret.put("model", Build.MANUFACTURER + " " + Build.MODEL);
            ret.put("androidVersion", Build.VERSION.RELEASE);
            ret.put("satellitesUsed", satellitesUsed);
            ret.put("satellitesInView", satellitesInView);
            ret.put("constellations", gnssConstellations);

            AudioManager audio = (AudioManager) ctx.getSystemService(Context.AUDIO_SERVICE);
            if (audio != null) {
                int maxVol = Math.max(1, audio.getStreamMaxVolume(AudioManager.STREAM_MUSIC));
                int curVol = audio.getStreamVolume(AudioManager.STREAM_MUSIC);
                ret.put("volumePct", Math.round((curVol * 100.0) / maxVol));
            } else {
                ret.put("volumePct", 60);
            }

            boolean wifiOn = false;
            try {
                WifiManager wm = (WifiManager) ctx.getApplicationContext().getSystemService(Context.WIFI_SERVICE);
                if (wm != null) wifiOn = wm.isWifiEnabled();
            } catch (Exception ignored) {}
            ret.put("wifiEnabled", wifiOn);

            boolean btOn = false;
            try {
                BluetoothAdapter ba = BluetoothAdapter.getDefaultAdapter();
                if (ba != null) btOn = ba.isEnabled();
            } catch (Exception ignored) {}
            ret.put("btEnabled", btOn);
            ret.put("speechAvailable", SpeechRecognizer.isRecognitionAvailable(ctx));
        } catch (Exception ignored) {}
        call.resolve(ret);
    }

    @PluginMethod
    public void setMediaVolume(PluginCall call) {
        int pct = call.getInt("percent", 50);
        try {
            AudioManager audio = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
            if (audio != null) {
                int maxVol = Math.max(1, audio.getStreamMaxVolume(AudioManager.STREAM_MUSIC));
                int target = Math.max(0, Math.min(maxVol, Math.round((pct / 100f) * maxVol)));
                audio.setStreamVolume(AudioManager.STREAM_MUSIC, target, 0);
            }
        } catch (Exception ignored) {}
        call.resolve();
    }

    private String drawableToBase64(Drawable drawable) {
        if (drawable == null) return "";
        try {
            Bitmap bmp = Bitmap.createBitmap(96, 96, Bitmap.Config.ARGB_8888);
            Canvas canvas = new Canvas(bmp);
            drawable.setBounds(0, 0, canvas.getWidth(), canvas.getHeight());
            drawable.draw(canvas);
            ByteArrayOutputStream baos = new ByteArrayOutputStream();
            bmp.compress(Bitmap.CompressFormat.PNG, 90, baos);
            bmp.recycle();
            return "data:image/png;base64," + Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP);
        } catch (Exception e) {
            return "";
        }
    }

    @PluginMethod
    public void getInstalledApps(PluginCall call) {
        new Thread(() -> {
            try {
                PackageManager pm = getContext().getPackageManager();
                Intent mainIntent = new Intent(Intent.ACTION_MAIN, null);
                mainIntent.addCategory(Intent.CATEGORY_LAUNCHER);
                List<ResolveInfo> apps = pm.queryIntentActivities(mainIntent, 0);

                Collections.sort(apps, new Comparator<ResolveInfo>() {
                    @Override
                    public int compare(ResolveInfo a, ResolveInfo b) {
                        return a.loadLabel(pm).toString().compareToIgnoreCase(b.loadLabel(pm).toString());
                    }
                });

                JSArray arr = new JSArray();
                String selfPkg = getContext().getPackageName();
                for (ResolveInfo ri : apps) {
                    String pkg = ri.activityInfo.packageName;
                    if (pkg.equals(selfPkg)) continue;
                    Drawable iconDrawable = null;
                    try {
                        iconDrawable = ri.loadIcon(pm);
                        if (iconDrawable == null) iconDrawable = pm.getApplicationIcon(pkg);
                    } catch (Exception ignored) {}
                    JSObject item = new JSObject();
                    item.put("name", ri.loadLabel(pm).toString());
                    item.put("packageName", pkg);
                    item.put("icon", drawableToBase64(iconDrawable));
                    arr.put(item);
                }
                JSObject ret = new JSObject();
                ret.put("apps", arr);
                call.resolve(ret);
            } catch (Exception e) {
                JSObject ret = new JSObject();
                ret.put("apps", new JSArray());
                call.resolve(ret);
            }
        }).start();
    }

    private boolean tryLaunchPackage(PackageManager pm, String pkg) {
        if (pkg == null || pkg.isEmpty()) return false;
        try {
            Intent intent = pm.getLaunchIntentForPackage(pkg);
            if (intent != null) {
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(intent);
                return true;
            }
        } catch (Exception ignored) {}
        return false;
    }

    private boolean tryLaunchByKeywords(PackageManager pm, String[] exactPkgs, String[] keywords) {
        for (String pkg : exactPkgs) {
            if (tryLaunchPackage(pm, pkg)) return true;
        }
        try {
            Intent mainIntent = new Intent(Intent.ACTION_MAIN, null);
            mainIntent.addCategory(Intent.CATEGORY_LAUNCHER);
            List<ResolveInfo> apps = pm.queryIntentActivities(mainIntent, 0);
            String selfPkg = getContext().getPackageName();
            for (ResolveInfo ri : apps) {
                String pkg = ri.activityInfo.packageName;
                if (pkg.equals(selfPkg)) continue;
                String hay = (pkg + " " + ri.loadLabel(pm).toString()).toLowerCase(Locale.US);
                for (String kw : keywords) {
                    if (hay.contains(kw)) {
                        Intent launch = new Intent(Intent.ACTION_MAIN);
                        launch.addCategory(Intent.CATEGORY_LAUNCHER);
                        launch.setClassName(pkg, ri.activityInfo.name);
                        launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        getContext().startActivity(launch);
                        return true;
                    }
                }
            }
        } catch (Exception ignored) {}
        return false;
    }

    @PluginMethod
    public void launchApp(PluginCall call) {
        String pkg = call.getString("packageName", "");
        boolean ok = tryLaunchPackage(getContext().getPackageManager(), pkg);
        JSObject ret = new JSObject();
        ret.put("launched", ok);
        call.resolve(ret);
    }

    @PluginMethod
    public void launchCarFunction(PluginCall call) {
        String type = call.getString("type", "").toUpperCase(Locale.US);
        String customPkg = call.getString("customPackage", "");
        PackageManager pm = getContext().getPackageManager();
        boolean launched = false;

        if (customPkg != null && !customPkg.isEmpty()) {
            launched = tryLaunchPackage(pm, customPkg);
        }

        if (!launched) {
            if ("CARPLAY".equals(type)) {
                launched = tryLaunchByKeywords(pm,
                    new String[]{
                        "com.zjinnova.zlink", "com.zjinnova.tlink", "com.zjinnova.zlink5",
                        "cn.manstep.phonemirrorBox", "com.suding.speedplay", "com.carletter.car",
                        "com.carlink.car", "com.ts.carplay", "com.syu.carlink", "com.carbit.carlife",
                        "gb.xxy.hr"
                    },
                    new String[]{"zlink", "tlink", "carplay", "carlink", "autokit", "speedplay", "phone link", "phonelink"}
                );
            } else if ("RADIO".equals(type)) {
                launched = tryLaunchByKeywords(pm,
                    new String[]{
                        "com.syu.radio", "com.tw.radio", "com.microntek.radio", "com.qf.radio",
                        "com.xyauto.radio", "com.ts.radio", "com.autochips.fmradio", "com.android.fmradio",
                        "com.jancar.radio", "com.fyt.radio", "com.car.radio", "com.atc.radio",
                        "com.ts.MainUI", "com.hct.radio", "com.goodocom.radio"
                    },
                    new String[]{"radio", "fmradio", "tuner", "fm "}
                );
            } else if ("BLUETOOTH".equals(type)) {
                launched = tryLaunchByKeywords(pm,
                    new String[]{
                        "com.syu.bt", "com.tw.bt", "com.microntek.bluetooth", "com.qf.bt",
                        "com.xyauto.bt", "com.ts.bt", "com.goodocom.gocsdk", "com.iv.bt",
                        "com.fyt.bt", "com.car.bt", "com.atc.bt", "com.hct.bt", "com.android.dialer"
                    },
                    new String[]{"bluetooth", "btphone", "btmusic", "carbt", "gocsdk", "bt call", "phone"}
                );
                if (!launched) {
                    try {
                        Intent i = new Intent(Settings.ACTION_BLUETOOTH_SETTINGS);
                        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        getContext().startActivity(i);
                        launched = true;
                    } catch (Exception ignored) {}
                }
            } else if ("EQUALIZER".equals(type)) {
                launched = tryLaunchByKeywords(pm,
                    new String[]{
                        "com.syu.eq", "com.tw.eq", "com.microntek.eq", "com.qf.dsp",
                        "com.xyauto.eq", "com.ts.eq", "com.fyt.eq", "com.car.eq",
                        "com.hct.eq", "com.android.musicfx", "com.maxmpz.equalizer"
                    },
                    new String[]{"equalizer", "dsp", ".eq", "soundset", "amp", "audiofx"}
                );
                if (!launched) {
                    try {
                        Intent i = new Intent(AudioEffect.ACTION_DISPLAY_AUDIO_EFFECT_CONTROL_PANEL);
                        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        getContext().startActivity(i);
                        launched = true;
                    } catch (Exception ignored) {}
                }
                if (!launched) {
                    try {
                        Intent i = new Intent(Settings.ACTION_SOUND_SETTINGS);
                        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        getContext().startActivity(i);
                        launched = true;
                    } catch (Exception ignored) {}
                }
            } else if ("SETTINGS".equals(type)) {
                try {
                    Intent i = new Intent(Settings.ACTION_SETTINGS);
                    i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    getContext().startActivity(i);
                    launched = true;
                } catch (Exception ignored) {}
            } else if ("MAPS".equals(type)) {
                launched = tryLaunchByKeywords(pm,
                    new String[]{"com.google.android.apps.maps", "com.waze", "com.here.app.maps"},
                    new String[]{"maps", "waze", "navi"}
                );
            } else if ("YOUTUBE".equals(type)) {
                launched = tryLaunchByKeywords(pm,
                    new String[]{"com.google.android.youtube", "com.vanced.android.youtube", "app.revanced.android.youtube", "com.google.android.youtube.tv"},
                    new String[]{"youtube"}
                );
            } else if ("YTMUSIC".equals(type)) {
                launched = tryLaunchByKeywords(pm,
                    new String[]{"com.google.android.apps.youtube.music"},
                    new String[]{"yt music", "youtube music"}
                );
            } else if ("SPOTIFY".equals(type)) {
                launched = tryLaunchByKeywords(pm,
                    new String[]{"com.spotify.music", "com.spotify.lite", "com.syu.music", "com.tw.music"},
                    new String[]{"spotify", "music", "player"}
                );
            } else if ("WAZE".equals(type)) {
                launched = tryLaunchByKeywords(pm,
                    new String[]{"com.waze"},
                    new String[]{"waze"}
                );
            } else if ("CHROME".equals(type)) {
                launched = tryLaunchByKeywords(pm,
                    new String[]{"com.android.chrome", "org.chromium.chrome"},
                    new String[]{"chrome", "browser"}
                );
            } else if ("WHATSAPP".equals(type)) {
                launched = tryLaunchByKeywords(pm,
                    new String[]{"com.whatsapp", "com.whatsapp.w4b"},
                    new String[]{"whatsapp"}
                );
            }
        }

        JSObject ret = new JSObject();
        ret.put("launched", launched);
        call.resolve(ret);
    }

    @PluginMethod
    public void mediaControl(PluginCall call) {
        String action = call.getString("action", "play_pause");
        int keyCode = KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE;
        if ("next".equals(action)) keyCode = KeyEvent.KEYCODE_MEDIA_NEXT;
        else if ("prev".equals(action)) keyCode = KeyEvent.KEYCODE_MEDIA_PREVIOUS;
        try {
            AudioManager am = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
            if (am != null) {
                am.dispatchMediaKeyEvent(new KeyEvent(KeyEvent.ACTION_DOWN, keyCode));
                am.dispatchMediaKeyEvent(new KeyEvent(KeyEvent.ACTION_UP, keyCode));
            }
        } catch (Exception ignored) {}
        call.resolve();
    }

    @PluginMethod
    public void openGeoIntent(PluginCall call) {
        String uriStr = call.getString("uri", "");
        boolean ok = false;
        try {
            Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(uriStr));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            ok = true;
        } catch (Exception ignored) {}
        JSObject ret = new JSObject();
        ret.put("launched", ok);
        call.resolve(ret);
    }

    @PluginMethod
    public void shareText(PluginCall call) {
        String text = call.getString("text", "");
        try {
            Intent sendIntent = new Intent(Intent.ACTION_SEND);
            sendIntent.putExtra(Intent.EXTRA_TEXT, text);
            sendIntent.setType("text/plain");
            Intent chooser = Intent.createChooser(sendIntent, "Share Allion GPS");
            chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(chooser);
        } catch (Exception ignored) {}
        call.resolve();
    }
}