import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const ANDROID_APP_DIR = path.join(ROOT, 'android', 'app');
const MAIN_DIR = path.join(ANDROID_APP_DIR, 'src', 'main');
const APP_ID = 'com.worktrack.proattendance2026';
const JAVA_PKG_DIR = path.join(MAIN_DIR, 'java', 'com', 'worktrack', 'proattendance2026');
const RES_DIR = path.join(MAIN_DIR, 'res');
const RES_XML_DIR = path.join(RES_DIR, 'xml');
const RES_LAYOUT_DIR = path.join(RES_DIR, 'layout');
const RES_DRAWABLE_DIR = path.join(RES_DIR, 'drawable');
const RES_VALUES_DIR = path.join(RES_DIR, 'values');
const MANIFEST_PATH = path.join(MAIN_DIR, 'AndroidManifest.xml');
const FILE_PATHS_XML = path.join(RES_XML_DIR, 'file_paths.xml');
const MAIN_ACTIVITY_JAVA = path.join(JAVA_PKG_DIR, 'MainActivity.java');
const LEGACY_UPDATER_PLUGIN_JAVA = path.join(JAVA_PKG_DIR, 'ApkUpdaterPlugin.java');
const WIDGET_PROVIDER_JAVA = path.join(JAVA_PKG_DIR, 'WorkTrackQuickWidget.java');
const CALENDAR_WIDGET_PROVIDER_JAVA = path.join(JAVA_PKG_DIR, 'WorkTrackCalendarWidget.java');
const WIDGET_ACTIVITY_JAVA = path.join(JAVA_PKG_DIR, 'QuickLogWidgetActivity.java');
const WIDGET_PLUGIN_JAVA = path.join(JAVA_PKG_DIR, 'WorkTrackWidgetPlugin.java');
const BUILD_GRADLE = path.join(ANDROID_APP_DIR, 'build.gradle');
const BUILD_GRADLE_KTS = path.join(ANDROID_APP_DIR, 'build.gradle.kts');
const PROGUARD_RULES = path.join(ANDROID_APP_DIR, 'proguard-rules.pro');

const APP_VERSION = String(process.env.APP_VERSION || process.env.VITE_APP_VERSION || '1.0.0')
  .trim()
  .replace(/^v/i, '');
const APP_VERSION_CODE = Math.max(
  1,
  parseInt(String(process.env.APP_VERSION_CODE || '1').trim(), 10) || 1
);


const WORKTRACK_QUICK_WIDGET_SOURCE = `package com.worktrack.proattendance2026;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.widget.RemoteViews;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

public class WorkTrackQuickWidget extends AppWidgetProvider {
    public static final String PREFS_NAME = "worktrack_widget_prefs";
    public static final String KEY_DATE_ID = "date_id";
    public static final String KEY_STATUS = "status";
    public static final String KEY_IS_LATE = "is_late";
    public static final String KEY_IN_TIME = "in_time";
    public static final String KEY_OUT_TIME = "out_time";
    public static final String KEY_SHIFT_IN = "shift_in_time";
    public static final String KEY_SHIFT_OUT = "shift_out_time";
    public static final String KEY_COMPANY = "company_name";
    public static final String KEY_PENDING_LOGS = "pending_widget_logs";
    public static final String KEY_RECORDS_MAP = "calendar_records_map";
    public static final String KEY_HOLIDAY_DATES = "sl_holiday_dates";

    public static String getTodayDateId() {
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
    }

    public static String getShortDateLabel() {
        return new SimpleDateFormat("MMM d", Locale.US).format(new Date()).toUpperCase(Locale.US);
    }

    public static int getStatusColor(String status, boolean isLate) {
        if (status == null || status.trim().isEmpty()) {
            return Color.parseColor("#64748b"); // Unlogged (Gray)
        }
        String s = status.trim();
        if ("Present".equalsIgnoreCase(s)) {
            return isLate ? Color.parseColor("#06b6d4") : Color.parseColor("#00ff88");
        }
        if ("Full Day Leave".equalsIgnoreCase(s) || "Leave".equalsIgnoreCase(s)) {
            return Color.parseColor("#ff4444");
        }
        if ("Holiday".equalsIgnoreCase(s)) {
            return Color.parseColor("#a855f7");
        }
        if (s.toLowerCase(Locale.US).contains("half") || s.toLowerCase(Locale.US).contains("short")) {
            return Color.parseColor("#ffaa00");
        }
        return Color.parseColor("#64748b");
    }

    public static String getShortStatusTag(String status, boolean isLate) {
        if (status == null || status.trim().isEmpty()) return "TAP";
        String s = status.trim();
        if ("Present".equalsIgnoreCase(s)) return isLate ? "LATE" : "IN";
        if ("Full Day Leave".equalsIgnoreCase(s) || "Leave".equalsIgnoreCase(s)) return "LEAVE";
        if ("Holiday".equalsIgnoreCase(s)) return "HOLIDAY";
        if (s.toLowerCase(Locale.US).contains("half")) return "HALF";
        if (s.toLowerCase(Locale.US).contains("short")) return "SHORT";
        return "TAP";
    }

    public static void updateAllWidgets(Context context) {
        if (context == null) return;
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        ComponentName component = new ComponentName(context, WorkTrackQuickWidget.class);
        int[] ids = manager.getAppWidgetIds(component);
        if (ids != null && ids.length > 0) {
            for (int appWidgetId : ids) {
                updateAppWidget(context, manager, appWidgetId);
            }
        }
    }

    static void updateAppWidget(Context context, AppWidgetManager manager, int appWidgetId) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String today = getTodayDateId();
        String savedDate = prefs.getString(KEY_DATE_ID, "");
        String status = "";
        boolean isLate = false;
        if (today.equals(savedDate)) {
            status = prefs.getString(KEY_STATUS, "");
            isLate = prefs.getBoolean(KEY_IS_LATE, false);
        }

        int dotColor = getStatusColor(status, isLate);
        String shortTag = getShortStatusTag(status, isLate);

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_worktrack_quick);
        views.setTextViewText(R.id.widget_date_text, getShortDateLabel());
        views.setTextViewText(R.id.widget_status_text, shortTag);
        views.setTextColor(R.id.widget_status_text, dotColor);
        views.setInt(R.id.widget_status_dot, "setColorFilter", dotColor);

        Intent intent = new Intent(context, QuickLogWidgetActivity.class);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pendingIntent = PendingIntent.getActivity(
            context,
            0,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.widget_root, pendingIntent);

        manager.updateAppWidget(appWidgetId, views);
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            updateAppWidget(context, appWidgetManager, appWidgetId);
        }
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (intent != null && AppWidgetManager.ACTION_APPWIDGET_UPDATE.equals(intent.getAction())) {
            updateAllWidgets(context);
        }
    }
}
`;

const QUICK_LOG_WIDGET_ACTIVITY_SOURCE = `package com.worktrack.proattendance2026;

import android.app.Activity;
import android.app.TimePickerDialog;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.text.format.DateFormat;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

public class QuickLogWidgetActivity extends Activity {
    private SharedPreferences prefs;
    private String todayId;
    private String currentStatus = "";
    private boolean currentIsLate = false;
    private String currentInTime = "";
    private String currentOutTime = "";
    private String selectedInTime = "";
    private String selectedOutTime = "";
    private String shiftInTime = "08:30";
    private String shiftOutTime = "17:00";

    private TextView summaryView;
    private TextView inTimeValueView;
    private TextView outTimeValueView;

    private int dp(int value) {
        return Math.round(TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP,
            value,
            getResources().getDisplayMetrics()
        ));
    }

    private static int parseMinutes(String hhmm) {
        if (hhmm == null || !hhmm.contains(":")) return -1;
        String[] parts = hhmm.trim().split(":");
        if (parts.length < 2) return -1;
        try {
            return Integer.parseInt(parts[0]) * 60 + Integer.parseInt(parts[1]);
        } catch (NumberFormatException ignored) {
            return -1;
        }
    }

    private static int[] parseHourMinute(String hhmm, String fallback) {
        String target = (hhmm != null && hhmm.contains(":")) ? hhmm : fallback;
        int mins = parseMinutes(target);
        if (mins < 0) mins = 8 * 60 + 30;
        return new int[] { mins / 60, mins % 60 };
    }

    private static String formatHHMM(int hour, int minute) {
        return String.format(Locale.US, "%02d:%02d", hour, minute);
    }

    private static String formatDisplayTime(String hhmm) {
        int mins = parseMinutes(hhmm);
        if (mins < 0) return "--:--";
        int h = mins / 60;
        int m = mins % 60;
        String suffix = h >= 12 ? "PM" : "AM";
        int h12 = h % 12;
        if (h12 == 0) h12 = 12;
        return String.format(Locale.US, "%02d:%02d %s", h12, m, suffix);
    }

    private boolean computeIsLate(String status, String inTime) {
        if (!"Present".equalsIgnoreCase(status)) return false;
        int inMins = parseMinutes(inTime);
        int shiftMins = parseMinutes(shiftInTime);
        return inMins >= 0 && shiftMins >= 0 && inMins > shiftMins;
    }

    private String getNowTime() {
        return new SimpleDateFormat("HH:mm", Locale.US).format(new Date());
    }

    private void refreshSummaryBanner() {
        if (summaryView == null) return;
        boolean previewLate = currentStatus.isEmpty()
            ? computeIsLate("Present", selectedInTime)
            : computeIsLate(currentStatus, selectedInTime);
        int statusColor = currentStatus.isEmpty()
            ? (previewLate ? Color.parseColor("#06B6D4") : Color.parseColor("#94A3B8"))
            : WorkTrackQuickWidget.getStatusColor(currentStatus, previewLate);

        String statusText;
        if (currentStatus == null || currentStatus.isEmpty()) {
            statusText = previewLate
                ? "Not logged yet  •  In time is after " + formatDisplayTime(shiftInTime) + " (Late)"
                : "Not logged yet today  •  Shift starts " + formatDisplayTime(shiftInTime);
        } else {
            statusText = currentStatus + (previewLate ? " (Late)" : "")
                + "  •  " + formatDisplayTime(selectedInTime)
                + " → " + formatDisplayTime(selectedOutTime);
        }
        summaryView.setText(statusText);
        summaryView.setTextColor(statusColor);

        GradientDrawable summaryBg = new GradientDrawable();
        summaryBg.setColor(Color.parseColor("#18FFFFFF"));
        summaryBg.setCornerRadius(dp(10));
        summaryBg.setStroke(dp(1), statusColor & 0x55FFFFFF);
        summaryView.setBackground(summaryBg);
    }

    private void openTimePicker(boolean isInTime) {
        String initial = isInTime ? selectedInTime : selectedOutTime;
        String now = getNowTime();
        int[] hm = parseHourMinute(initial, now);
        boolean is24Hour = DateFormat.is24HourFormat(this);

        TimePickerDialog dialog = new TimePickerDialog(
            this,
            android.R.style.Theme_DeviceDefault_Dialog_Alert,
            (view, hourOfDay, minute) -> {
                String chosen = formatHHMM(hourOfDay, minute);
                if (isInTime) {
                    selectedInTime = chosen;
                    if (inTimeValueView != null) {
                        inTimeValueView.setText(formatDisplayTime(chosen));
                    }
                } else {
                    selectedOutTime = chosen;
                    if (outTimeValueView != null) {
                        outTimeValueView.setText(formatDisplayTime(chosen));
                    }
                }
                refreshSummaryBanner();
            },
            hm[0],
            hm[1],
            is24Hour
        );
        dialog.setTitle(isInTime ? "Select In-Time" : "Select Out-Time");
        dialog.show();
    }

    private LinearLayout buildTimePill(String caption, String hhmm, boolean isInTime) {
        LinearLayout pill = new LinearLayout(this);
        pill.setOrientation(LinearLayout.VERTICAL);
        pill.setPadding(dp(12), dp(8), dp(12), dp(8));
        pill.setGravity(Gravity.CENTER_VERTICAL);
        pill.setOnClickListener(v -> openTimePicker(isInTime));

        GradientDrawable bg = new GradientDrawable();
        bg.setColor(Color.parseColor("#1400FF88"));
        bg.setCornerRadius(dp(12));
        bg.setStroke(dp(1), Color.parseColor(isInTime ? "#5500FF88" : "#5506B6D4"));
        pill.setBackground(bg);

        TextView label = new TextView(this);
        label.setText(caption);
        label.setTextColor(Color.parseColor("#94A3B8"));
        label.setTextSize(TypedValue.COMPLEX_UNIT_SP, 10);
        label.setTypeface(Typeface.DEFAULT_BOLD);
        pill.addView(label);

        TextView value = new TextView(this);
        value.setText(formatDisplayTime(hhmm));
        value.setTextColor(Color.parseColor(isInTime ? "#00FF88" : "#06B6D4"));
        value.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        value.setTypeface(Typeface.DEFAULT_BOLD);
        LinearLayout.LayoutParams valLp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT,
            ViewGroup.LayoutParams.WRAP_CONTENT
        );
        valLp.topMargin = dp(2);
        value.setLayoutParams(valLp);
        pill.addView(value);

        if (isInTime) inTimeValueView = value;
        else outTimeValueView = value;

        return pill;
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        requestWindowFeature(Window.FEATURE_NO_TITLE);

        prefs = getSharedPreferences(WorkTrackQuickWidget.PREFS_NAME, MODE_PRIVATE);
        todayId = WorkTrackQuickWidget.getTodayDateId();
        shiftInTime = prefs.getString(WorkTrackQuickWidget.KEY_SHIFT_IN, "08:30");
        shiftOutTime = prefs.getString(WorkTrackQuickWidget.KEY_SHIFT_OUT, "17:00");
        String company = prefs.getString(WorkTrackQuickWidget.KEY_COMPANY, "WorkTrack");

        String savedDate = prefs.getString(WorkTrackQuickWidget.KEY_DATE_ID, "");
        if (todayId.equals(savedDate)) {
            currentStatus = prefs.getString(WorkTrackQuickWidget.KEY_STATUS, "");
            currentIsLate = prefs.getBoolean(WorkTrackQuickWidget.KEY_IS_LATE, false);
            currentInTime = prefs.getString(WorkTrackQuickWidget.KEY_IN_TIME, "");
            currentOutTime = prefs.getString(WorkTrackQuickWidget.KEY_OUT_TIME, "");
        }

        String nowTime = getNowTime();
        selectedInTime = (currentInTime != null && !currentInTime.trim().isEmpty()) ? currentInTime : nowTime;
        selectedOutTime = (currentOutTime != null && !currentOutTime.trim().isEmpty()) ? currentOutTime : nowTime;

        Window window = getWindow();
        if (window != null) {
            window.setBackgroundDrawableResource(android.R.color.transparent);
            WindowManager.LayoutParams lp = window.getAttributes();
            lp.width = WindowManager.LayoutParams.MATCH_PARENT;
            lp.height = WindowManager.LayoutParams.WRAP_CONTENT;
            lp.gravity = Gravity.CENTER;
            lp.dimAmount = 0.6f;
            window.addFlags(WindowManager.LayoutParams.FLAG_DIM_BEHIND);
            window.setAttributes(lp);
        }

        LinearLayout outer = new LinearLayout(this);
        outer.setOrientation(LinearLayout.VERTICAL);
        outer.setPadding(dp(20), dp(12), dp(20), dp(12));
        outer.setOnClickListener(v -> finish());

        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setPadding(dp(18), dp(16), dp(18), dp(16));
        card.setOnClickListener(v -> { /* consume click inside card */ });
        GradientDrawable cardBg = new GradientDrawable();
        cardBg.setColor(Color.parseColor("#EC08110D"));
        cardBg.setCornerRadius(dp(20));
        cardBg.setStroke(dp(1), Color.parseColor("#5500FF88"));
        card.setBackground(cardBg);

        LinearLayout header = new LinearLayout(this);
        header.setOrientation(LinearLayout.HORIZONTAL);
        header.setGravity(Gravity.CENTER_VERTICAL);

        LinearLayout titleCol = new LinearLayout(this);
        titleCol.setOrientation(LinearLayout.VERTICAL);
        titleCol.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        TextView brand = new TextView(this);
        brand.setText("WorkTrack Quick Log");
        brand.setTextColor(Color.parseColor("#00FF88"));
        brand.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        brand.setTypeface(Typeface.DEFAULT_BOLD);
        titleCol.addView(brand);

        TextView dateTitle = new TextView(this);
        String prettyDate = new SimpleDateFormat("EEE, MMM d", Locale.US).format(new Date());
        dateTitle.setText(prettyDate + (company != null && !company.isEmpty() ? "  •  " + company : ""));
        dateTitle.setTextColor(Color.WHITE);
        dateTitle.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        dateTitle.setTypeface(Typeface.DEFAULT_BOLD);
        titleCol.addView(dateTitle);

        TextView closeBtn = new TextView(this);
        closeBtn.setText("✕");
        closeBtn.setTextColor(Color.parseColor("#94A3B8"));
        closeBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 18);
        closeBtn.setPadding(dp(10), dp(4), dp(4), dp(4));
        closeBtn.setOnClickListener(v -> finish());

        header.addView(titleCol);
        header.addView(closeBtn);
        card.addView(header);

        summaryView = new TextView(this);
        summaryView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
        summaryView.setPadding(dp(10), dp(6), dp(10), dp(6));
        LinearLayout.LayoutParams summaryLp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.WRAP_CONTENT
        );
        summaryLp.topMargin = dp(10);
        summaryLp.bottomMargin = dp(10);
        summaryView.setLayoutParams(summaryLp);
        refreshSummaryBanner();
        card.addView(summaryView);

        // Interactive manual In-Time / Out-Time pills (tap to open Android TimePickerDialog)
        LinearLayout timeRow = new LinearLayout(this);
        timeRow.setOrientation(LinearLayout.HORIZONTAL);
        LinearLayout.LayoutParams timeRowLp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.WRAP_CONTENT
        );
        timeRowLp.bottomMargin = dp(10);
        timeRow.setLayoutParams(timeRowLp);

        LinearLayout inPill = buildTimePill("IN TIME (TAP TO EDIT)", selectedInTime, true);
        LinearLayout outPill = buildTimePill("OUT TIME (TAP TO EDIT)", selectedOutTime, false);
        timeRow.addView(inPill, pillParams(true));
        timeRow.addView(outPill, pillParams(false));
        card.addView(timeRow);

        // Quick clock buttons: In Now / Out Now
        LinearLayout row1 = new LinearLayout(this);
        row1.setOrientation(LinearLayout.HORIZONTAL);
        row1.addView(buildActionButton("In Now", "#00FF88", "#050807", true, v -> {
            String now = getNowTime();
            selectedInTime = now;
            if (inTimeValueView != null) inTimeValueView.setText(formatDisplayTime(now));
            String outToSave = (currentOutTime != null && !currentOutTime.trim().isEmpty())
                ? currentOutTime
                : "";
            saveWidgetLog("in_now", "Present", selectedInTime, outToSave, "Clocked IN at " + formatDisplayTime(now));
        }), buttonParams(true));
        row1.addView(buildActionButton("Out Now", "#06B6D4", "#041418", true, v -> {
            String now = getNowTime();
            selectedOutTime = now;
            if (outTimeValueView != null) outTimeValueView.setText(formatDisplayTime(now));
            saveWidgetLog("out_now", "Present", selectedInTime, selectedOutTime, "Clocked OUT at " + formatDisplayTime(now));
        }), buttonParams(false));
        card.addView(row1);

        // Status buttons: Present / Leave / Holiday (saves chosen status + edited In/Out times)
        LinearLayout row2 = new LinearLayout(this);
        row2.setOrientation(LinearLayout.HORIZONTAL);
        LinearLayout.LayoutParams row2Lp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.WRAP_CONTENT
        );
        row2Lp.topMargin = dp(10);
        row2.setLayoutParams(row2Lp);

        row2.addView(buildActionButton("Present", "#1E00FF88", "#00FF88", false, v -> {
            saveWidgetLog("status", "Present", selectedInTime, selectedOutTime, "Marked Present");
        }), tripleParams(0));

        row2.addView(buildActionButton("Leave", "#22FF4444", "#FF6B6B", false, v -> {
            saveWidgetLog("status", "Full Day Leave", selectedInTime, selectedOutTime, "Marked Leave");
        }), tripleParams(1));

        row2.addView(buildActionButton("Holiday", "#22A855F7", "#C084FC", false, v -> {
            saveWidgetLog("status", "Holiday", selectedInTime, selectedOutTime, "Marked Holiday");
        }), tripleParams(2));

        card.addView(row2);

        outer.addView(card);
        setContentView(outer);
    }

    private LinearLayout.LayoutParams pillParams(boolean left) {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        if (left) lp.rightMargin = dp(6);
        else lp.leftMargin = dp(6);
        return lp;
    }

    private LinearLayout.LayoutParams buttonParams(boolean left) {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, dp(46), 1f);
        if (left) lp.rightMargin = dp(6);
        else lp.leftMargin = dp(6);
        return lp;
    }

    private LinearLayout.LayoutParams tripleParams(int index) {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, dp(42), 1f);
        if (index == 0) lp.rightMargin = dp(4);
        else if (index == 1) {
            lp.leftMargin = dp(4);
            lp.rightMargin = dp(4);
        } else {
            lp.leftMargin = dp(4);
        }
        return lp;
    }

    private TextView buildActionButton(
        String label,
        String bgHex,
        String textHex,
        boolean solid,
        View.OnClickListener listener
    ) {
        TextView btn = new TextView(this);
        btn.setText(label);
        btn.setGravity(Gravity.CENTER);
        btn.setTextColor(Color.parseColor(textHex));
        btn.setTextSize(TypedValue.COMPLEX_UNIT_SP, solid ? 14 : 13);
        btn.setTypeface(Typeface.DEFAULT_BOLD);
        btn.setOnClickListener(listener);

        GradientDrawable gd = new GradientDrawable();
        gd.setColor(Color.parseColor(bgHex));
        gd.setCornerRadius(dp(12));
        if (!solid) {
            gd.setStroke(dp(1), Color.parseColor(textHex) & 0x66FFFFFF);
        }
        btn.setBackground(gd);
        return btn;
    }

    private void saveWidgetLog(
        String action,
        String status,
        String inTime,
        String outTime,
        String toastMessage
    ) {
        boolean isLate = computeIsLate(status, inTime);
        long nowMs = System.currentTimeMillis();

        SharedPreferences.Editor editor = prefs.edit();
        editor.putString(WorkTrackQuickWidget.KEY_DATE_ID, todayId);
        editor.putString(WorkTrackQuickWidget.KEY_STATUS, status);
        editor.putBoolean(WorkTrackQuickWidget.KEY_IS_LATE, isLate);
        editor.putString(WorkTrackQuickWidget.KEY_IN_TIME, inTime == null ? "" : inTime);
        editor.putString(WorkTrackQuickWidget.KEY_OUT_TIME, outTime == null ? "" : outTime);

        try {
            String existing = prefs.getString(WorkTrackQuickWidget.KEY_PENDING_LOGS, "[]");
            JSONArray arr = new JSONArray(existing);
            JSONObject entry = new JSONObject();
            entry.put("dateId", todayId);
            entry.put("action", action);
            entry.put("status", status);
            entry.put("inTime", inTime == null ? "" : inTime);
            entry.put("outTime", outTime == null ? "" : outTime);
            entry.put("updatedAt", nowMs);
            arr.put(entry);
            editor.putString(WorkTrackQuickWidget.KEY_PENDING_LOGS, arr.toString());
        } catch (Exception ignored) {
            // Keep widget responsive even if JSON append fails
        }

        try {
            String rawMap = prefs.getString(WorkTrackQuickWidget.KEY_RECORDS_MAP, "{}");
            JSONObject mapObj = new JSONObject(rawMap);
            JSONObject dayObj = new JSONObject();
            dayObj.put("status", status);
            dayObj.put("isLate", isLate);
            mapObj.put(todayId, dayObj);
            editor.putString(WorkTrackQuickWidget.KEY_RECORDS_MAP, mapObj.toString());
        } catch (Exception ignored) {
            // Keep widget responsive even if calendar map update fails
        }

        editor.apply();
        WorkTrackQuickWidget.updateAllWidgets(this);
        WorkTrackCalendarWidget.updateAllWidgets(this);
        Toast.makeText(this, "WorkTrack: " + toastMessage + (isLate ? " (Late)" : ""), Toast.LENGTH_SHORT).show();
        finish();
    }
}
`;

const WORKTRACK_WIDGET_PLUGIN_SOURCE = `package com.worktrack.proattendance2026;

import android.content.Context;
import android.content.SharedPreferences;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONArray;
import org.json.JSONObject;

@CapacitorPlugin(name = "WorkTrackWidget")
public class WorkTrackWidgetPlugin extends Plugin {
    @PluginMethod
    public void syncTodayStatus(PluginCall call) {
        Context context = getContext();
        if (context == null) {
            call.resolve();
            return;
        }
        SharedPreferences prefs = context.getSharedPreferences(
            WorkTrackQuickWidget.PREFS_NAME,
            Context.MODE_PRIVATE
        );
        prefs.edit()
            .putString(WorkTrackQuickWidget.KEY_DATE_ID, call.getString("dateId", WorkTrackQuickWidget.getTodayDateId()))
            .putString(WorkTrackQuickWidget.KEY_STATUS, call.getString("status", ""))
            .putBoolean(WorkTrackQuickWidget.KEY_IS_LATE, Boolean.TRUE.equals(call.getBoolean("isLate", false)))
            .putString(WorkTrackQuickWidget.KEY_IN_TIME, call.getString("inTime", ""))
            .putString(WorkTrackQuickWidget.KEY_OUT_TIME, call.getString("outTime", ""))
            .putString(WorkTrackQuickWidget.KEY_SHIFT_IN, call.getString("shiftInTime", "08:30"))
            .putString(WorkTrackQuickWidget.KEY_SHIFT_OUT, call.getString("shiftOutTime", "17:00"))
            .putString(WorkTrackQuickWidget.KEY_COMPANY, call.getString("companyName", "WorkTrack"))
            .apply();

        WorkTrackQuickWidget.updateAllWidgets(context);
        WorkTrackCalendarWidget.updateAllWidgets(context);
        call.resolve();
    }

    @PluginMethod
    public void syncCalendarRecords(PluginCall call) {
        Context context = getContext();
        if (context == null) {
            call.resolve();
            return;
        }
        SharedPreferences prefs = context.getSharedPreferences(
            WorkTrackQuickWidget.PREFS_NAME,
            Context.MODE_PRIVATE
        );
        SharedPreferences.Editor editor = prefs.edit();
        String recordsJson = call.getString("recordsJson");
        if (recordsJson != null && !recordsJson.trim().isEmpty()) {
            editor.putString(WorkTrackQuickWidget.KEY_RECORDS_MAP, recordsJson);
        }
        String holidaysJson = call.getString("holidaysJson");
        if (holidaysJson != null && !holidaysJson.trim().isEmpty()) {
            editor.putString(WorkTrackQuickWidget.KEY_HOLIDAY_DATES, holidaysJson);
        }
        String companyName = call.getString("companyName");
        if (companyName != null && !companyName.trim().isEmpty()) {
            editor.putString(WorkTrackQuickWidget.KEY_COMPANY, companyName);
        }
        editor.apply();

        WorkTrackCalendarWidget.updateAllWidgets(context);
        call.resolve();
    }

    @PluginMethod
    public void drainPendingLogs(PluginCall call) {
        Context context = getContext();
        JSArray outLogs = new JSArray();
        if (context != null) {
            SharedPreferences prefs = context.getSharedPreferences(
                WorkTrackQuickWidget.PREFS_NAME,
                Context.MODE_PRIVATE
            );
            String raw = prefs.getString(WorkTrackQuickWidget.KEY_PENDING_LOGS, "[]");
            try {
                JSONArray arr = new JSONArray(raw);
                for (int i = 0; i < arr.length(); i++) {
                    JSONObject obj = arr.optJSONObject(i);
                    if (obj != null) {
                        outLogs.put(obj);
                    }
                }
            } catch (Exception ignored) {
                // Return empty list if corrupted
            }
            prefs.edit().putString(WorkTrackQuickWidget.KEY_PENDING_LOGS, "[]").apply();
        }
        JSObject ret = new JSObject();
        ret.put("logs", outLogs);
        call.resolve(ret);
    }
}
`;

const SRI_LANKA_HOLIDAY_DATES = [
  // 2026
  '2026-01-03', '2026-01-15', '2026-02-01', '2026-02-04', '2026-02-15',
  '2026-03-02', '2026-03-21', '2026-04-01', '2026-04-03', '2026-04-13',
  '2026-04-14', '2026-05-01', '2026-05-02', '2026-05-28', '2026-05-30',
  '2026-06-29', '2026-07-29', '2026-08-26', '2026-08-27', '2026-09-26',
  '2026-10-25', '2026-11-08', '2026-11-24', '2026-12-23', '2026-12-25',
  // 2027
  '2027-01-15', '2027-01-22', '2027-02-04', '2027-02-20', '2027-03-06',
  '2027-03-10', '2027-03-22', '2027-03-26', '2027-04-13', '2027-04-14',
  '2027-04-20', '2027-05-01', '2027-05-17', '2027-05-19', '2027-05-20',
  '2027-06-18', '2027-07-18', '2027-08-15', '2027-08-16', '2027-09-15',
  '2027-10-15', '2027-10-28', '2027-11-13', '2027-12-13', '2027-12-25',
];

function buildJavaIdArray(prefix, count) {
  const items = [];
  for (let i = 0; i < count; i++) items.push(`R.id.${prefix}_${i}`);
  const rows = [];
  for (let i = 0; i < items.length; i += 7) {
    rows.push('        ' + items.slice(i, i + 7).join(', '));
  }
  return rows.join(',\n');
}

const WORKTRACK_CALENDAR_WIDGET_SOURCE = `package com.worktrack.proattendance2026;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.view.View;
import android.widget.RemoteViews;
import java.text.SimpleDateFormat;
import java.util.Arrays;
import java.util.Calendar;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;
import org.json.JSONObject;

public class WorkTrackCalendarWidget extends AppWidgetProvider {
    private static final int COLOR_SUNDAY = Color.parseColor("#EF4444");
    private static final int COLOR_TODAY = Color.parseColor("#00FF88");
    private static final int COLOR_DAY_TEXT = Color.parseColor("#F1F5F9");
    private static final int COLOR_HOLIDAY = Color.parseColor("#A855F7");

    private static final Set<String> SRI_LANKA_HOLIDAYS = new HashSet<>(Arrays.asList(
${SRI_LANKA_HOLIDAY_DATES.map((d) => `        "${d}"`).join(',\n')}
    ));

    private static final int[] ROW_IDS = {
        R.id.cal_row_0, R.id.cal_row_1, R.id.cal_row_2,
        R.id.cal_row_3, R.id.cal_row_4, R.id.cal_row_5
    };

    private static final int[] CELL_IDS = {
${buildJavaIdArray('cal_cell', 42)}
    };

    private static final int[] DAY_IDS = {
${buildJavaIdArray('cal_day', 42)}
    };

    private static final int[] DOT_IDS = {
${buildJavaIdArray('cal_dot', 42)}
    };

    public static void updateAllWidgets(Context context) {
        if (context == null) return;
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        ComponentName component = new ComponentName(context, WorkTrackCalendarWidget.class);
        int[] ids = manager.getAppWidgetIds(component);
        if (ids != null && ids.length > 0) {
            for (int appWidgetId : ids) {
                updateAppWidget(context, manager, appWidgetId);
            }
        }
    }

    static void updateAppWidget(Context context, AppWidgetManager manager, int appWidgetId) {
        SharedPreferences prefs = context.getSharedPreferences(
            WorkTrackQuickWidget.PREFS_NAME,
            Context.MODE_PRIVATE
        );
        String company = prefs.getString(WorkTrackQuickWidget.KEY_COMPANY, "WorkTrack");
        String rawRecords = prefs.getString(WorkTrackQuickWidget.KEY_RECORDS_MAP, "{}");
        String rawHolidays = prefs.getString(WorkTrackQuickWidget.KEY_HOLIDAY_DATES, "[]");

        JSONObject recordsObj;
        try {
            recordsObj = new JSONObject(rawRecords);
        } catch (Exception ignored) {
            recordsObj = new JSONObject();
        }

        Set<String> holidayDates = new HashSet<>(SRI_LANKA_HOLIDAYS);
        try {
            org.json.JSONArray holidayArr = new org.json.JSONArray(rawHolidays);
            for (int h = 0; h < holidayArr.length(); h++) {
                String d = holidayArr.optString(h, "").trim();
                if (d.length() == 10) {
                    holidayDates.add(d);
                }
            }
        } catch (Exception ignored) {
            // Keep bundled 2026-2027 holiday baseline
        }

        Calendar now = Calendar.getInstance();
        int year = now.get(Calendar.YEAR);
        int month = now.get(Calendar.MONTH); // 0-based
        int todayDay = now.get(Calendar.DAY_OF_MONTH);

        Calendar firstDay = (Calendar) now.clone();
        firstDay.set(Calendar.DAY_OF_MONTH, 1);
        int dow = firstDay.get(Calendar.DAY_OF_WEEK); // 1=Sun..7=Sat
        int mondayOffset = (dow == Calendar.SUNDAY) ? 6 : (dow - Calendar.MONDAY);
        int daysInMonth = firstDay.getActualMaximum(Calendar.DAY_OF_MONTH);

        String monthTitle = new SimpleDateFormat("MMMM yyyy", Locale.US)
            .format(firstDay.getTime())
            .toUpperCase(Locale.US);

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_worktrack_calendar);
        views.setTextViewText(R.id.cal_month_title, monthTitle);
        views.setTextViewText(
            R.id.cal_company_label,
            (company != null && !company.trim().isEmpty()) ? company : "WorkTrack"
        );

        int[] rowHasDay = new int[6];

        for (int i = 0; i < 42; i++) {
            int dayNum = i - mondayOffset + 1;
            int row = i / 7;
            int col = i % 7;

            if (dayNum < 1 || dayNum > daysInMonth) {
                views.setTextViewText(DAY_IDS[i], "");
                views.setViewVisibility(DOT_IDS[i], View.INVISIBLE);
                views.setInt(CELL_IDS[i], "setBackgroundResource", 0);
                continue;
            }

            rowHasDay[row] = 1;
            String dateId = String.format(Locale.US, "%04d-%02d-%02d", year, month + 1, dayNum);
            boolean isToday = (dayNum == todayDay);
            boolean isSunday = (col == 6);
            boolean isHolidayDate = holidayDates.contains(dateId);

            views.setTextViewText(DAY_IDS[i], String.valueOf(dayNum));
            if (isSunday) {
                views.setTextColor(DAY_IDS[i], COLOR_SUNDAY);
            } else if (isToday) {
                views.setTextColor(DAY_IDS[i], COLOR_TODAY);
            } else {
                views.setTextColor(DAY_IDS[i], COLOR_DAY_TEXT);
            }

            if (isToday) {
                views.setInt(CELL_IDS[i], "setBackgroundResource", R.drawable.widget_calendar_today_bg);
            } else if (isHolidayDate) {
                views.setInt(CELL_IDS[i], "setBackgroundResource", R.drawable.widget_calendar_holiday_bg);
            } else {
                views.setInt(CELL_IDS[i], "setBackgroundResource", 0);
            }

            JSONObject rec = recordsObj.optJSONObject(dateId);
            if (rec != null) {
                String status = rec.optString("status", "");
                boolean isLate = rec.optBoolean("isLate", false);
                if (!status.trim().isEmpty()) {
                    int dotColor = WorkTrackQuickWidget.getStatusColor(status, isLate);
                    views.setViewVisibility(DOT_IDS[i], View.VISIBLE);
                    views.setInt(DOT_IDS[i], "setColorFilter", dotColor);
                } else if (isHolidayDate) {
                    views.setViewVisibility(DOT_IDS[i], View.VISIBLE);
                    views.setInt(DOT_IDS[i], "setColorFilter", COLOR_HOLIDAY);
                } else {
                    views.setViewVisibility(DOT_IDS[i], View.INVISIBLE);
                }
            } else if (isHolidayDate) {
                views.setViewVisibility(DOT_IDS[i], View.VISIBLE);
                views.setInt(DOT_IDS[i], "setColorFilter", COLOR_HOLIDAY);
            } else {
                views.setViewVisibility(DOT_IDS[i], View.INVISIBLE);
            }
        }

        for (int r = 0; r < 6; r++) {
            views.setViewVisibility(ROW_IDS[r], rowHasDay[r] == 1 ? View.VISIBLE : View.GONE);
        }

        Intent launchIntent = new Intent(context, MainActivity.class);
        launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pendingIntent = PendingIntent.getActivity(
            context,
            101,
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.cal_widget_root, pendingIntent);

        manager.updateAppWidget(appWidgetId, views);
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            updateAppWidget(context, appWidgetManager, appWidgetId);
        }
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (intent != null && AppWidgetManager.ACTION_APPWIDGET_UPDATE.equals(intent.getAction())) {
            updateAllWidgets(context);
        }
    }
}
`;

const MAIN_ACTIVITY_SOURCE = `package com.worktrack.proattendance2026;

import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.core.content.FileProvider;
import com.getcapacitor.BridgeActivity;
import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    private static final String DEFAULT_APK_NAME = "WorkTrack-update.apk";
    private static final int MAX_REDIRECTS = 10;
    private static final int CONNECT_TIMEOUT_MS = 20000;
    private static final int READ_TIMEOUT_MS = 60000;

    private final ExecutorService downloadExecutor = Executors.newSingleThreadExecutor();
    private volatile long lastInstallerLaunchMs = 0L;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(WorkTrackWidgetPlugin.class);
        super.onCreate(savedInstanceState);

        if (this.bridge != null && this.bridge.getWebView() != null) {
            this.bridge.getWebView().addJavascriptInterface(new AndroidFileBridge(), "AndroidFileBridge");
        }

        deleteCachedApks(getExternalCacheDir());
        deleteCachedApks(getCacheDir());
    }

    @Override
    public void onResume() {
        super.onResume();
        if (lastInstallerLaunchMs == 0L || (System.currentTimeMillis() - lastInstallerLaunchMs) > 1200L) {
            lastInstallerLaunchMs = 0L;
            deleteCachedApks(getExternalCacheDir());
            deleteCachedApks(getCacheDir());
        }
    }

    @Override
    public void onDestroy() {
        downloadExecutor.shutdownNow();
        super.onDestroy();
    }

    private int deleteCachedApks(File dir) {
        if (dir == null || !dir.exists() || !dir.isDirectory()) {
            return 0;
        }
        int deleted = 0;
        try {
            File[] files = dir.listFiles();
            if (files != null) {
                for (File file : files) {
                    if (file.isDirectory()) {
                        deleted += deleteCachedApks(file);
                    } else if (file.isFile() && file.getName().toLowerCase().endsWith(".apk")) {
                        if (file.delete()) {
                            deleted++;
                        }
                    }
                }
            }
        } catch (Exception ignored) {
            // Cleanup is best-effort
        }
        return deleted;
    }

    private void launchApkInstaller(File apkFile) throws Exception {
        Uri apkUri = FileProvider.getUriForFile(
            MainActivity.this,
            getPackageName() + ".fileprovider",
            apkFile
        );

        Intent installIntent = new Intent(Intent.ACTION_VIEW);
        installIntent.setDataAndType(apkUri, "application/vnd.android.package-archive");
        installIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);

        lastInstallerLaunchMs = System.currentTimeMillis();
        startActivity(installIntent);
    }

    private static String sanitizeApkFileName(String fileName, String apkUrl) {
        String candidate = fileName;
        if (candidate == null || candidate.trim().isEmpty()) {
            try {
                candidate = Uri.parse(apkUrl).getLastPathSegment();
            } catch (Exception ignored) {
                candidate = null;
            }
        }
        if (candidate != null) {
            String base = new File(candidate).getName();
            String clean = base.replaceAll("[^a-zA-Z0-9._-]", "_");
            if (clean.toLowerCase().endsWith(".apk") && clean.length() > 4) {
                return clean;
            }
        }
        return DEFAULT_APK_NAME;
    }

    private void dispatchUpdateEvent(final JSONObject payload) {
        final String js = "window.dispatchEvent(new CustomEvent('worktrack-apk-update', { detail: "
            + payload.toString() + " }));";
        runOnUiThread(() -> {
            try {
                if (this.bridge != null && this.bridge.getWebView() != null) {
                    WebView webView = this.bridge.getWebView();
                    webView.evaluateJavascript(js, null);
                }
            } catch (Exception ignored) {
                // WebView may already be detached
            }
        });
    }

    private void emitProgress(int percent, long bytesDownloaded, long totalBytes) {
        try {
            JSONObject obj = new JSONObject();
            obj.put("type", "progress");
            obj.put("percent", percent);
            obj.put("bytesDownloaded", bytesDownloaded);
            obj.put("totalBytes", totalBytes);
            dispatchUpdateEvent(obj);
        } catch (Exception ignored) {}
    }

    private void emitResult(String status, String message) {
        try {
            JSONObject obj = new JSONObject();
            obj.put("type", "result");
            obj.put("status", status);
            obj.put("message", message);
            dispatchUpdateEvent(obj);
        } catch (Exception ignored) {}
    }

    public class AndroidFileBridge {
        @JavascriptInterface
        public int cleanupCachedApks() {
            int deleted = 0;
            deleted += deleteCachedApks(getExternalCacheDir());
            deleted += deleteCachedApks(getCacheDir());
            return deleted;
        }

        @JavascriptInterface
        public void downloadAndInstallUpdate(final String apkUrl, final String fileName) {
            if (apkUrl == null || apkUrl.trim().isEmpty()) {
                emitResult("error", "A valid APK download URL is required.");
                return;
            }
            final String cleanUrl = apkUrl.trim();
            if (!cleanUrl.startsWith("https://") && !cleanUrl.startsWith("http://")) {
                emitResult("error", "Download URL must use http or https.");
                return;
            }

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                if (!getPackageManager().canRequestPackageInstalls()) {
                    try {
                        Intent permIntent = new Intent(
                            Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                            Uri.parse("package:" + getPackageName())
                        );
                        permIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        startActivity(permIntent);
                        emitResult(
                            "permission_required",
                            "Please enable 'Install unknown apps' for WorkTrack, then return and tap Download & Install Update again."
                        );
                    } catch (Exception ex) {
                        emitResult("error", "Unable to open Install Unknown Apps settings: " + ex.getMessage());
                    }
                    return;
                }
            }

            downloadExecutor.execute(() -> performDownload(cleanUrl, fileName));
        }

        private void performDownload(String initialUrl, String fileName) {
            HttpURLConnection connection = null;
            InputStream input = null;
            FileOutputStream output = null;
            File apkFile = null;

            try {
                deleteCachedApks(getExternalCacheDir());
                deleteCachedApks(getCacheDir());

                File targetDir = getExternalCacheDir();
                if (targetDir == null) {
                    targetDir = getCacheDir();
                }
                if (targetDir == null || (!targetDir.exists() && !targetDir.mkdirs())) {
                    emitResult("error", "Could not access cache directory for APK update.");
                    return;
                }

                String safeName = sanitizeApkFileName(fileName, initialUrl);
                apkFile = new File(targetDir, safeName);
                if (apkFile.exists()) {
                    apkFile.delete();
                }

                String currentUrl = initialUrl;
                int redirectCount = 0;

                while (true) {
                    if (redirectCount > MAX_REDIRECTS) {
                        throw new IOException("Too many redirects while downloading APK.");
                    }

                    URL url = new URL(currentUrl);
                    connection = (HttpURLConnection) url.openConnection();
                    connection.setInstanceFollowRedirects(false);
                    connection.setConnectTimeout(CONNECT_TIMEOUT_MS);
                    connection.setReadTimeout(READ_TIMEOUT_MS);
                    connection.setRequestProperty("User-Agent", "WorkTrack-Android-Updater");
                    connection.setRequestProperty("Accept", "application/octet-stream, */*");
                    connection.connect();

                    int statusCode = connection.getResponseCode();
                    if (
                        statusCode == HttpURLConnection.HTTP_MOVED_PERM ||
                        statusCode == HttpURLConnection.HTTP_MOVED_TEMP ||
                        statusCode == HttpURLConnection.HTTP_SEE_OTHER ||
                        statusCode == 307 ||
                        statusCode == 308
                    ) {
                        String location = connection.getHeaderField("Location");
                        connection.disconnect();
                        if (location == null || location.trim().isEmpty()) {
                            throw new IOException("Redirect response missing Location header.");
                        }
                        URL resolved = new URL(url, location);
                        currentUrl = resolved.toString();
                        redirectCount++;
                        continue;
                    }

                    if (statusCode < 200 || statusCode >= 300) {
                        throw new IOException("Download failed with HTTP " + statusCode);
                    }
                    break;
                }

                long totalBytes = connection.getContentLengthLong();
                if (totalBytes <= 0) {
                    String contentLen = connection.getHeaderField("Content-Length");
                    if (contentLen != null) {
                        try {
                            totalBytes = Long.parseLong(contentLen.trim());
                        } catch (NumberFormatException ignored) {
                            totalBytes = -1;
                        }
                    }
                }

                input = new BufferedInputStream(connection.getInputStream());
                output = new FileOutputStream(apkFile);

                byte[] buffer = new byte[8192];
                long downloaded = 0;
                int bytesRead;
                int lastPercent = -1;
                long lastNotifyTime = 0L;

                emitProgress(0, 0, Math.max(0, totalBytes));

                while ((bytesRead = input.read(buffer)) != -1) {
                    output.write(buffer, 0, bytesRead);
                    downloaded += bytesRead;

                    long now = System.currentTimeMillis();
                    int percent = totalBytes > 0
                        ? (int) Math.min(100, Math.round((downloaded * 100.0) / totalBytes))
                        : 0;

                    if (percent != lastPercent && (now - lastNotifyTime >= 100L || percent == 100)) {
                        lastPercent = percent;
                        lastNotifyTime = now;
                        emitProgress(percent, downloaded, Math.max(0, totalBytes));
                    }
                }

                output.flush();
                output.close();
                output = null;
                input.close();
                input = null;
                connection.disconnect();
                connection = null;

                emitProgress(100, downloaded, Math.max(downloaded, totalBytes));

                final File readyApk = apkFile;
                runOnUiThread(() -> {
                    try {
                        launchApkInstaller(readyApk);
                        emitResult("installing", "Download complete. Launching Android package installer...");
                    } catch (Exception ex) {
                        lastInstallerLaunchMs = 0L;
                        if (readyApk.exists()) {
                            readyApk.delete();
                        }
                        emitResult("error", "Unable to launch package installer: " + ex.getMessage());
                    }
                });
            } catch (Exception ex) {
                if (apkFile != null && apkFile.exists()) {
                    apkFile.delete();
                }
                lastInstallerLaunchMs = 0L;
                emitResult("error", "Update download failed: " + ex.getMessage());
            } finally {
                try {
                    if (output != null) output.close();
                } catch (IOException ignored) {}
                try {
                    if (input != null) input.close();
                } catch (IOException ignored) {}
                if (connection != null) {
                    connection.disconnect();
                }
            }
        }
    }
}
`;

const WIDGET_BG_XML = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <solid android:color="#EB050807" />
    <corners android:radius="14dp" />
    <stroke
        android:width="1dp"
        android:color="#4400FF88" />
</shape>
`;

const WIDGET_STATUS_DOT_XML = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="oval">
    <solid android:color="#64748B" />
    <size
        android:width="10dp"
        android:height="10dp" />
</shape>
`;

const WIDGET_LAYOUT_XML = `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/widget_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/widget_bg"
    android:gravity="center"
    android:orientation="vertical"
    android:padding="4dp">

    <TextView
        android:id="@+id/widget_date_text"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:includeFontPadding="false"
        android:maxLines="1"
        android:text="DEC 30"
        android:textColor="#FFFFFF"
        android:textSize="11sp"
        android:textStyle="bold" />

    <LinearLayout
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_marginTop="4dp"
        android:gravity="center_vertical"
        android:orientation="horizontal">

        <ImageView
            android:id="@+id/widget_status_dot"
            android:layout_width="7dp"
            android:layout_height="7dp"
            android:contentDescription="Attendance status indicator"
            android:src="@drawable/widget_status_dot" />

        <TextView
            android:id="@+id/widget_status_text"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginStart="3dp"
            android:includeFontPadding="false"
            android:maxLines="1"
            android:text="TAP"
            android:textColor="#64748B"
            android:textSize="8sp"
            android:textStyle="bold" />
    </LinearLayout>
</LinearLayout>
`;

const WIDGET_INFO_XML = `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:initialLayout="@layout/widget_worktrack_quick"
    android:minWidth="40dp"
    android:minHeight="40dp"
    android:previewLayout="@layout/widget_worktrack_quick"
    android:resizeMode="horizontal|vertical"
    android:targetCellWidth="1"
    android:targetCellHeight="1"
    android:updatePeriodMillis="1800000"
    android:widgetCategory="home_screen" />
`;

const WIDGET_STYLES_XML = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="WorkTrackWidgetDialog" parent="android:Theme.DeviceDefault.Dialog.NoActionBar">
        <item name="android:windowBackground">@android:color/transparent</item>
        <item name="android:windowIsTranslucent">true</item>
        <item name="android:windowNoTitle">true</item>
        <item name="android:backgroundDimEnabled">true</item>
        <item name="android:windowAnimationStyle">@android:style/Animation.Dialog</item>
    </style>
</resources>
`;

const CALENDAR_WIDGET_BG_XML = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <solid android:color="#EC050807" />
    <corners android:radius="20dp" />
    <stroke
        android:width="1dp"
        android:color="#4400FF88" />
</shape>
`;

const CALENDAR_WIDGET_TODAY_BG_XML = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <solid android:color="#2600FF88" />
    <corners android:radius="8dp" />
    <stroke
        android:width="1dp"
        android:color="#00FF88" />
</shape>
`;

const CALENDAR_WIDGET_HOLIDAY_BG_XML = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <solid android:color="#1FA855F7" />
    <corners android:radius="8dp" />
    <stroke
        android:width="1dp"
        android:color="#66A855F7" />
</shape>
`;

const CALENDAR_WIDGET_DOT_XML = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="oval">
    <solid android:color="#64748B" />
    <size
        android:width="5dp"
        android:height="5dp" />
</shape>
`;

const CALENDAR_WIDGET_INFO_XML = `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:initialLayout="@layout/widget_worktrack_calendar"
    android:minWidth="250dp"
    android:minHeight="180dp"
    android:previewLayout="@layout/widget_worktrack_calendar"
    android:resizeMode="horizontal|vertical"
    android:targetCellWidth="4"
    android:targetCellHeight="3"
    android:updatePeriodMillis="1800000"
    android:widgetCategory="home_screen" />
`;

function buildCalendarWidgetLayoutXml() {
  const days = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
  const headerCells = days
    .map(
      (d) => `        <TextView
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:gravity="center"
            android:includeFontPadding="false"
            android:text="${d}"
            android:textColor="${d === 'SUN' ? '#EF4444' : '#94A3B8'}"
            android:textSize="9sp"
            android:textStyle="bold" />`
    )
    .join('\n');

  const rowsXml = [];
  for (let r = 0; r < 6; r++) {
    const cellsXml = [];
    for (let c = 0; c < 7; c++) {
      const idx = r * 7 + c;
      cellsXml.push(`        <LinearLayout
            android:id="@+id/cal_cell_${idx}"
            android:layout_width="0dp"
            android:layout_height="match_parent"
            android:layout_margin="1dp"
            android:layout_weight="1"
            android:gravity="center"
            android:orientation="vertical">

            <TextView
                android:id="@+id/cal_day_${idx}"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:includeFontPadding="false"
                android:text=""
                android:textColor="${c === 6 ? '#EF4444' : '#F1F5F9'}"
                android:textSize="11sp"
                android:textStyle="bold" />

            <ImageView
                android:id="@+id/cal_dot_${idx}"
                android:layout_width="5dp"
                android:layout_height="5dp"
                android:layout_marginTop="2dp"
                android:contentDescription="Day status indicator"
                android:src="@drawable/widget_calendar_dot"
                android:visibility="invisible" />
        </LinearLayout>`);
    }
    rowsXml.push(`    <LinearLayout
        android:id="@+id/cal_row_${r}"
        android:layout_width="match_parent"
        android:layout_height="0dp"
        android:layout_weight="1"
        android:orientation="horizontal">
${cellsXml.join('\n')}
    </LinearLayout>`);
  }

  return `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/cal_widget_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/widget_calendar_bg"
    android:orientation="vertical"
    android:padding="10dp">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginBottom="6dp"
        android:gravity="center_vertical"
        android:orientation="horizontal">

        <LinearLayout
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:orientation="vertical">

            <TextView
                android:id="@+id/cal_month_title"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:includeFontPadding="false"
                android:maxLines="1"
                android:text="JANUARY 2027"
                android:textColor="#FFFFFF"
                android:textSize="13sp"
                android:textStyle="bold" />

            <TextView
                android:id="@+id/cal_company_label"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_marginTop="1dp"
                android:ellipsize="end"
                android:includeFontPadding="false"
                android:maxLines="1"
                android:text="WorkTrack"
                android:textColor="#00FF88"
                android:textSize="9sp"
                android:textStyle="bold" />
        </LinearLayout>

        <TextView
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:includeFontPadding="false"
            android:text="OPEN"
            android:textColor="#00FF88"
            android:textSize="9sp"
            android:textStyle="bold" />
    </LinearLayout>

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginBottom="3dp"
        android:orientation="horizontal">
${headerCells}
    </LinearLayout>

${rowsXml.join('\n')}

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginTop="5dp"
        android:gravity="center"
        android:orientation="horizontal">

        <ImageView
            android:layout_width="5dp"
            android:layout_height="5dp"
            android:contentDescription="Present"
            android:src="@drawable/widget_calendar_dot"
            android:tint="#00FF88" />
        <TextView
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginStart="3dp"
            android:layout_marginEnd="7dp"
            android:includeFontPadding="false"
            android:text="IN"
            android:textColor="#94A3B8"
            android:textSize="8sp"
            android:textStyle="bold" />

        <ImageView
            android:layout_width="5dp"
            android:layout_height="5dp"
            android:contentDescription="Late"
            android:src="@drawable/widget_calendar_dot"
            android:tint="#06B6D4" />
        <TextView
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginStart="3dp"
            android:layout_marginEnd="7dp"
            android:includeFontPadding="false"
            android:text="LATE"
            android:textColor="#94A3B8"
            android:textSize="8sp"
            android:textStyle="bold" />

        <ImageView
            android:layout_width="5dp"
            android:layout_height="5dp"
            android:contentDescription="Half or Short Leave"
            android:src="@drawable/widget_calendar_dot"
            android:tint="#FFAA00" />
        <TextView
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginStart="3dp"
            android:layout_marginEnd="7dp"
            android:includeFontPadding="false"
            android:text="HALF"
            android:textColor="#94A3B8"
            android:textSize="8sp"
            android:textStyle="bold" />

        <ImageView
            android:layout_width="5dp"
            android:layout_height="5dp"
            android:contentDescription="Leave"
            android:src="@drawable/widget_calendar_dot"
            android:tint="#FF4444" />
        <TextView
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginStart="3dp"
            android:layout_marginEnd="7dp"
            android:includeFontPadding="false"
            android:text="LEAVE"
            android:textColor="#94A3B8"
            android:textSize="8sp"
            android:textStyle="bold" />

        <ImageView
            android:layout_width="5dp"
            android:layout_height="5dp"
            android:contentDescription="Holiday"
            android:src="@drawable/widget_calendar_dot"
            android:tint="#A855F7" />
        <TextView
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginStart="3dp"
            android:includeFontPadding="false"
            android:text="HOL"
            android:textColor="#94A3B8"
            android:textSize="8sp"
            android:textStyle="bold" />
    </LinearLayout>
</LinearLayout>
`;
}

const PROGUARD_RULES_CONTENT = `# WorkTrack ProGuard / R8 Keep Rules
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod

# Keep WorkTrack app classes, Capacitor plugins, and Android widgets
-keep class com.worktrack.proattendance2026.** { *; }
-keep class com.getcapacitor.** { *; }
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
    @com.getcapacitor.PluginMethod <methods>;
}

# Keep Android AppWidget receivers and Activities
-keep public class * extends android.appwidget.AppWidgetProvider
-keep public class * extends android.app.Activity

# Keep Firebase / Play Services reflection targets
-keep class com.google.firebase.** { *; }
-dontwarn com.google.firebase.**
-dontwarn com.google.android.gms.**
-dontwarn org.apache.http.**
-dontwarn android.net.http.**
`;

function ensureFilePathsXml() {
  fs.mkdirSync(RES_XML_DIR, { recursive: true });
  const content = `<?xml version="1.0" encoding="utf-8"?>
<paths xmlns:android="http://schemas.android.com/apk/res/android">
    <cache-path name="apk_cache" path="." />
    <external-cache-path name="external_apk_cache" path="." />
    <external-path name="external_files" path="." />
</paths>
`;
  fs.writeFileSync(FILE_PATHS_XML, content, 'utf8');
  console.log(
    'Wrote res/xml/file_paths.xml (apk_cache, external_apk_cache, external_files)'
  );
}

function setApplicationAttribute(manifest, attrName, attrValue) {
  const attrRegex = new RegExp(`(<application\\b[^>]*?\\s)${attrName}="[^"]*"`, 's');
  if (attrRegex.test(manifest)) {
    return manifest.replace(attrRegex, `$1${attrName}="${attrValue}"`);
  }
  return manifest.replace(/<application\b/, `<application\n        ${attrName}="${attrValue}"`);
}

function updateAndroidManifest() {
  if (!fs.existsSync(MANIFEST_PATH)) {
    throw new Error(`AndroidManifest.xml not found at ${MANIFEST_PATH}`);
  }
  let manifest = fs.readFileSync(MANIFEST_PATH, 'utf8');

  if (!manifest.includes('android.permission.INTERNET')) {
    manifest = manifest.replace(
      '<application',
      '    <uses-permission android:name="android.permission.INTERNET" />\n\n    <application'
    );
  }

  if (!manifest.includes('android.permission.REQUEST_INSTALL_PACKAGES')) {
    manifest = manifest.replace(
      '<application',
      '    <uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES" />\n\n    <application'
    );
  }

  // Enforce Android security hardening on <application>
  manifest = setApplicationAttribute(manifest, 'android:allowBackup', 'false');
  manifest = setApplicationAttribute(manifest, 'android:usesCleartextTraffic', 'false');

  if (!manifest.includes('${applicationId}.fileprovider')) {
    const providerBlock = `
        <provider
            android:name="androidx.core.content.FileProvider"
            android:authorities="\${applicationId}.fileprovider"
            android:exported="false"
            android:grantUriPermissions="true">
            <meta-data
                android:name="android.support.FILE_PROVIDER_PATHS"
                android:resource="@xml/file_paths" />
        </provider>
    </application>`;
    manifest = manifest.replace('</application>', providerBlock);
  }

  // Ensure MainActivity launcher explicitly stays exported="true"
  manifest = manifest.replace(
    /(<activity\b[^>]*android:name="(?:\.MainActivity|com\.worktrack\.proattendance2026\.MainActivity)"[^>]*android:exported=")[^"]*"/s,
    '$1true"'
  );

  if (!manifest.includes('android:name=".WorkTrackQuickWidget"')) {
    const receiverBlock = `
        <receiver
            android:name=".WorkTrackQuickWidget"
            android:exported="true"
            android:label="WorkTrack Quick Log">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/worktrack_quick_widget_info" />
        </receiver>
    </application>`;
    manifest = manifest.replace('</application>', receiverBlock);
  } else {
    manifest = manifest.replace(
      /(<receiver\b[^>]*android:name="\.WorkTrackQuickWidget"[^>]*android:exported=")[^"]*"/s,
      '$1true"'
    );
  }

  if (!manifest.includes('android:name=".QuickLogWidgetActivity"')) {
    const activityBlock = `
        <activity
            android:name=".QuickLogWidgetActivity"
            android:excludeFromRecents="true"
            android:exported="true"
            android:taskAffinity=""
            android:theme="@style/WorkTrackWidgetDialog" />
    </application>`;
    manifest = manifest.replace('</application>', activityBlock);
  } else {
    manifest = manifest.replace(
      /(<activity\b[^>]*android:name="\.QuickLogWidgetActivity"[^>]*android:exported=")[^"]*"/s,
      '$1true"'
    );
  }

  if (!manifest.includes('android:name=".WorkTrackCalendarWidget"')) {
    const calendarReceiverBlock = `
        <receiver
            android:name=".WorkTrackCalendarWidget"
            android:exported="true"
            android:label="WorkTrack Monthly Calendar">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/worktrack_calendar_widget_info" />
        </receiver>
    </application>`;
    manifest = manifest.replace('</application>', calendarReceiverBlock);
  } else {
    manifest = manifest.replace(
      /(<receiver\b[^>]*android:name="\.WorkTrackCalendarWidget"[^>]*android:exported=")[^"]*"/s,
      '$1true"'
    );
  }

  // Ensure internal components (FileProvider or any other non-allowlisted receiver/activity) stay exported="false"
  // and allowlisted launcher/widget components stay exported="true" regardless of attribute order.
  manifest = manifest.replace(
    /(<provider\b[^>]*android:exported=")[^"]*"/gs,
    '$1false"'
  );
  manifest = manifest.replace(/<(activity|receiver)\b[^>]*>/gs, (tag) => {
    const isAllowlisted =
      tag.includes('MainActivity') ||
      tag.includes('.WorkTrackQuickWidget') ||
      tag.includes('.WorkTrackCalendarWidget') ||
      tag.includes('.QuickLogWidgetActivity');
    const targetValue = isAllowlisted ? 'true' : 'false';
    if (/android:exported="[^"]*"/.test(tag)) {
      return tag.replace(/android:exported="[^"]*"/, `android:exported="${targetValue}"`);
    }
    return tag.replace(/\/?>/, (end) => ` android:exported="${targetValue}"${end}`);
  });

  fs.writeFileSync(MANIFEST_PATH, manifest, 'utf8');
  console.log(
    'Updated AndroidManifest.xml (allowBackup=false, usesCleartextTraffic=false, explicit exported rules, permissions, FileProvider & widget)'
  );
}

function findMatchingBrace(text, openBraceIndex) {
  let depth = 0;
  for (let i = openBraceIndex; i < text.length; i++) {
    const ch = text[i];
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function updateBuildGradle() {
  if (!fs.existsSync(BUILD_GRADLE)) {
    if (fs.existsSync(BUILD_GRADLE_KTS)) {
      console.log('Detected build.gradle.kts; skipping Groovy patch.');
    } else {
      console.log('android/app/build.gradle not found; skipping Gradle patch.');
    }
    return;
  }

  let gradle = fs.readFileSync(BUILD_GRADLE, 'utf8');

  // 1. Permanent production applicationId/namespace and dynamic versionCode/versionName
  if (/namespace\s+["'][^"']*["']/.test(gradle)) {
    gradle = gradle.replace(/namespace\s+["'][^"']*["']/, `namespace "${APP_ID}"`);
  }
  if (/applicationId\s+["'][^"']*["']/.test(gradle)) {
    gradle = gradle.replace(/applicationId\s+["'][^"']*["']/, `applicationId "${APP_ID}"`);
  }
  gradle = gradle.replace(/versionCode\s+\d+/, `versionCode ${APP_VERSION_CODE}`);
  gradle = gradle.replace(/versionName\s+["'][^"']*["']/, `versionName "${APP_VERSION}"`);

  // 2. Remove any abiFilters restrictions so standard Capacitor packaging is preserved
  gradle = gradle.replace(/\s*ndk\s*\{[^{}]*abiFilters[^{}]*\}\s*/g, '\n');
  gradle = gradle.replace(/^\s*abiFilters\b.*$/gm, '');

  // 3. Configure sourceSets.main.assets.srcDirs = ['src/main/assets']
  const ssMatch = /sourceSets\s*\{/.exec(gradle);
  const sourceSetsBlock = `sourceSets {
        main {
            assets.srcDirs = ['src/main/assets']
        }
    }`;
  if (ssMatch) {
    const ssOpen = ssMatch.index + ssMatch[0].length - 1;
    const ssClose = findMatchingBrace(gradle, ssOpen);
    if (ssClose !== -1) {
      gradle = gradle.slice(0, ssMatch.index) + sourceSetsBlock + gradle.slice(ssClose + 1);
    }
  } else {
    const anchorIdx = gradle.search(/(?:signingConfigs|buildTypes)\s*\{/);
    if (anchorIdx !== -1) {
      gradle = gradle.slice(0, anchorIdx) + `${sourceSetsBlock}\n\n    ` + gradle.slice(anchorIdx);
    }
  }

  // 4. Configure signingConfigs.worktrackFixed (replace any existing signingConfigs block)
  const signingBlock = `signingConfigs {
        worktrackFixed {
            storeFile file("worktrack-signing.keystore")
            storeType "PKCS12"
            storePassword System.getenv('WORKTRACK_KEYSTORE_PASS') ?: 'worktrack2026'
            keyAlias System.getenv('WORKTRACK_KEY_ALIAS') ?: 'worktrack'
            keyPassword System.getenv('WORKTRACK_KEY_PASS') ?: 'worktrack2026'
            enableV1Signing true
            enableV2Signing true
        }
    }`;
  const scMatch = /signingConfigs\s*\{/.exec(gradle);
  if (scMatch) {
    const scOpen = scMatch.index + scMatch[0].length - 1;
    const scClose = findMatchingBrace(gradle, scOpen);
    if (scClose !== -1) {
      gradle = gradle.slice(0, scMatch.index) + signingBlock + gradle.slice(scClose + 1);
    }
  } else {
    const btIndex = gradle.search(/buildTypes\s*\{/);
    if (btIndex !== -1) {
      gradle = gradle.slice(0, btIndex) + `${signingBlock}\n\n    ` + gradle.slice(btIndex);
    }
  }

  // 5. Apply signingConfigs.worktrackFixed, minifyEnabled true, and shrinkResources true to both debug and release
  const btMatch = /buildTypes\s*\{/.exec(gradle);
  if (btMatch) {
    const openIdx = btMatch.index + btMatch[0].length - 1;
    const closeIdx = findMatchingBrace(gradle, openIdx);
    if (closeIdx !== -1) {
      const btContent = `
        debug {
            signingConfig signingConfigs.worktrackFixed
            minifyEnabled true
            shrinkResources true
            proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'
        }
        release {
            signingConfig signingConfigs.worktrackFixed
            minifyEnabled true
            shrinkResources true
            debuggable false
            proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'
        }
    `;
      gradle = gradle.slice(0, openIdx + 1) + btContent + gradle.slice(closeIdx);
    }
  }

  fs.writeFileSync(BUILD_GRADLE, gradle, 'utf8');
  fs.writeFileSync(PROGUARD_RULES, PROGUARD_RULES_CONTENT, 'utf8');
  console.log(
    `Configured build.gradle (v${APP_VERSION} / code ${APP_VERSION_CODE}, worktrackFixed signing on debug+release, R8 shrink, no abiFilters, assets srcDirs) and proguard-rules.pro`
  );
}

function main() {
  if (!fs.existsSync(MAIN_DIR)) {
    console.log('android/app/src/main not found yet; skipping Android configuration.');
    return;
  }

  console.log('Configuring WorkTrack Android project (widget, AndroidFileBridge OTA updater, worktrackFixed signing & R8)...');

  fs.mkdirSync(JAVA_PKG_DIR, { recursive: true });
  fs.mkdirSync(RES_XML_DIR, { recursive: true });
  fs.mkdirSync(RES_LAYOUT_DIR, { recursive: true });
  fs.mkdirSync(RES_DRAWABLE_DIR, { recursive: true });
  fs.mkdirSync(RES_VALUES_DIR, { recursive: true });

  // Remove legacy Capacitor ApkUpdaterPlugin if left over from an earlier build
  if (fs.existsSync(LEGACY_UPDATER_PLUGIN_JAVA)) {
    fs.unlinkSync(LEGACY_UPDATER_PLUGIN_JAVA);
    console.log('Removed legacy ApkUpdaterPlugin.java');
  }

  // Java sources
  fs.writeFileSync(WIDGET_PROVIDER_JAVA, WORKTRACK_QUICK_WIDGET_SOURCE, 'utf8');
  fs.writeFileSync(CALENDAR_WIDGET_PROVIDER_JAVA, WORKTRACK_CALENDAR_WIDGET_SOURCE, 'utf8');
  fs.writeFileSync(WIDGET_ACTIVITY_JAVA, QUICK_LOG_WIDGET_ACTIVITY_SOURCE, 'utf8');
  fs.writeFileSync(WIDGET_PLUGIN_JAVA, WORKTRACK_WIDGET_PLUGIN_SOURCE, 'utf8');
  fs.writeFileSync(MAIN_ACTIVITY_JAVA, MAIN_ACTIVITY_SOURCE, 'utf8');

  // XML resources (1x1 Quick-Log Widget)
  fs.writeFileSync(path.join(RES_DRAWABLE_DIR, 'widget_bg.xml'), WIDGET_BG_XML, 'utf8');
  fs.writeFileSync(path.join(RES_DRAWABLE_DIR, 'widget_status_dot.xml'), WIDGET_STATUS_DOT_XML, 'utf8');
  fs.writeFileSync(path.join(RES_LAYOUT_DIR, 'widget_worktrack_quick.xml'), WIDGET_LAYOUT_XML, 'utf8');
  fs.writeFileSync(path.join(RES_XML_DIR, 'worktrack_quick_widget_info.xml'), WIDGET_INFO_XML, 'utf8');
  fs.writeFileSync(path.join(RES_VALUES_DIR, 'styles_widget.xml'), WIDGET_STYLES_XML, 'utf8');

  // XML resources (4x3 Monthly Calendar Widget)
  fs.writeFileSync(path.join(RES_DRAWABLE_DIR, 'widget_calendar_bg.xml'), CALENDAR_WIDGET_BG_XML, 'utf8');
  fs.writeFileSync(path.join(RES_DRAWABLE_DIR, 'widget_calendar_today_bg.xml'), CALENDAR_WIDGET_TODAY_BG_XML, 'utf8');
  fs.writeFileSync(path.join(RES_DRAWABLE_DIR, 'widget_calendar_holiday_bg.xml'), CALENDAR_WIDGET_HOLIDAY_BG_XML, 'utf8');
  fs.writeFileSync(path.join(RES_DRAWABLE_DIR, 'widget_calendar_dot.xml'), CALENDAR_WIDGET_DOT_XML, 'utf8');
  fs.writeFileSync(path.join(RES_LAYOUT_DIR, 'widget_worktrack_calendar.xml'), buildCalendarWidgetLayoutXml(), 'utf8');
  fs.writeFileSync(path.join(RES_XML_DIR, 'worktrack_calendar_widget_info.xml'), CALENDAR_WIDGET_INFO_XML, 'utf8');

  ensureFilePathsXml();
  updateAndroidManifest();
  updateBuildGradle();

  console.log('WorkTrack Android configuration complete.');
}

main();
