package com.allion240.os;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.media.AudioManager;
import android.media.audiofx.AudioEffect;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.view.KeyEvent;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;

@SuppressWarnings("deprecation")
@CapacitorPlugin(name = "CarHardware")
public class CarHardwarePlugin extends Plugin {
    private LocationManager locationManager;
    private boolean gpsRunning = false;
    private Location lastValidLocation = null;

    private final LocationListener gpsListener = new LocationListener() {
        @Override
        public void onLocationChanged(Location location) {
            emitLocation(location);
        }
        @Override
        public void onProviderEnabled(String provider) {}
        @Override
        public void onProviderDisabled(String provider) {}
        public void onStatusChanged(String provider, int status, Bundle extras) {}
    };

    private void emitLocation(Location loc) {
        if (loc == null) return;
        double speedMs = 0.0;
        if (loc.hasSpeed()) {
            speedMs = Math.max(0.0, loc.getSpeed());
        } else if (lastValidLocation != null) {
            long dtMs = loc.getTime() - lastValidLocation.getTime();
            if (dtMs > 300 && dtMs < 5000) {
                float dist = loc.distanceTo(lastValidLocation);
                if (dist > 1.2f && dist < 250f) {
                    speedMs = dist / (dtMs / 1000.0);
                }
            }
        }
        if (speedMs < 0.45) speedMs = 0.0; // Eliminate stationary drift under 1.6 km/h

        double speedKmh = speedMs * 3.6;
        double distDeltaKm = 0.0;
        if (lastValidLocation != null && loc.getAccuracy() < 60f) {
            float d = loc.distanceTo(lastValidLocation);
            if (d > 1.5f && d < 300f) {
                distDeltaKm = d / 1000.0;
            }
        }
        lastValidLocation = loc;

        JSObject ret = new JSObject();
        ret.put("speedKmh", speedKmh);
        ret.put("rawSpeedMs", speedMs);
        ret.put("hasSpeed", loc.hasSpeed());
        ret.put("lat", loc.getLatitude());
        ret.put("lng", loc.getLongitude());
        ret.put("bearing", loc.hasBearing() ? loc.getBearing() : 0.0);
        ret.put("altitude", loc.hasAltitude() ? loc.getAltitude() : 0.0);
        ret.put("accuracy", loc.getAccuracy());
        ret.put("distDeltaKm", distDeltaKm);
        ret.put("provider", loc.getProvider() != null ? loc.getProvider() : "gps");
        ret.put("timestamp", loc.getTime());
        notifyListeners("gpsUpdate", ret);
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

        new Handler(Looper.getMainLooper()).post(() -> {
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
                            LocationManager.GPS_PROVIDER, 200L, 0f, gpsListener, Looper.getMainLooper()
                        );
                        Location last = locationManager.getLastKnownLocation(LocationManager.GPS_PROVIDER);
                        if (last != null) emitLocation(last);
                    }
                    if (locationManager.isProviderEnabled(LocationManager.NETWORK_PROVIDER)) {
                        locationManager.requestLocationUpdates(
                            LocationManager.NETWORK_PROVIDER, 2000L, 5f, gpsListener, Looper.getMainLooper()
                        );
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

    @PluginMethod
    public void getInstalledApps(PluginCall call) {
        try {
            PackageManager pm = getContext().getPackageManager();
            Intent mainIntent = new Intent(Intent.ACTION_MAIN, null);
            mainIntent.addCategory(Intent.CATEGORY_LAUNCHER);
            List<ResolveInfo> apps = pm.queryIntentActivities(mainIntent, 0);

            Collections.sort(apps, new Comparator<ResolveInfo>() {
                @Override
                public int compare(ResolveInfo a, ResolveInfo b) {
                    String la = a.loadLabel(pm).toString();
                    String lb = b.loadLabel(pm).toString();
                    return la.compareToIgnoreCase(lb);
                }
            });

            JSArray arr = new JSArray();
            String selfPkg = getContext().getPackageName();
            for (ResolveInfo ri : apps) {
                String pkg = ri.activityInfo.packageName;
                if (pkg.equals(selfPkg)) continue;
                String label = ri.loadLabel(pm).toString();
                JSObject item = new JSObject();
                item.put("name", label);
                item.put("packageName", pkg);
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
    }

    private boolean tryLaunchPackage(PackageManager pm, String pkg) {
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
        PackageManager pm = getContext().getPackageManager();
        boolean launched = false;

        if ("RADIO".equals(type)) {
            launched = tryLaunchByKeywords(pm,
                new String[]{
                    "com.syu.radio", "com.tw.radio", "com.microntek.radio", "com.qf.radio",
                    "com.xyauto.radio", "com.ts.radio", "com.autochips.fmradio", "com.android.fmradio",
                    "com.jancar.radio", "com.fyt.radio", "com.car.radio", "com.atc.radio", "com.ts.MainUI"
                },
                new String[]{"radio", "fmradio", "tuner"}
            );
        } else if ("BLUETOOTH".equals(type)) {
            launched = tryLaunchByKeywords(pm,
                new String[]{
                    "com.syu.bt", "com.tw.bt", "com.microntek.bluetooth", "com.qf.bt",
                    "com.xyauto.bt", "com.ts.bt", "com.goodocom.gocsdk", "com.iv.bt",
                    "com.fyt.bt", "com.car.bt", "com.atc.bt", "com.android.dialer"
                },
                new String[]{"bluetooth", "btphone", "btmusic", "carbt", "gocsdk", "phone"}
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
                    "com.android.musicfx", "com.maxmpz.equalizer"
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
                new String[]{"com.google.android.youtube", "com.vanced.android.youtube", "app.revanced.android.youtube"},
                new String[]{"youtube"}
            );
        } else if ("SPOTIFY".equals(type)) {
            launched = tryLaunchByKeywords(pm,
                new String[]{"com.spotify.music", "com.google.android.apps.youtube.music"},
                new String[]{"spotify", "music"}
            );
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
}
