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
const SCHEDULE_WIDGET_PROVIDER_JAVA = path.join(JAVA_PKG_DIR, 'WorkTrackScheduleWidget.java');
const SCHEDULE_WIDGET_SERVICE_JAVA = path.join(JAVA_PKG_DIR, 'WorkTrackScheduleService.java');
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

import android.Manifest;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.ContentUris;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.graphics.Color;
import android.net.Uri;
import android.provider.CalendarContract;
import android.view.View;
import android.widget.RemoteViews;
import androidx.core.content.ContextCompat;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Date;
import java.util.HashMap;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TimeZone;
import org.json.JSONObject;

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
    public static final String KEY_HOLIDAY_NAMES_MAP = "sl_holiday_names_map";
    public static final String KEY_THEME = "app_theme";
    public static final String KEY_WIDGET_MONTH_OFFSET = "widget_month_offset";
    public static final String KEY_JOBS_LIST = "jobs_list_json";
    public static final String KEY_ACTIVE_JOB_ID = "widget_active_job_id";
    public static final String KEY_ALL_RECORDS_MAP = "all_jobs_records_map";

    public static boolean isLightTheme(Context context) {
        if (context == null) return false;
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        return "light".equalsIgnoreCase(prefs.getString(KEY_THEME, "dark"));
    }

    public static String getTodayDateId() {
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
    }

    public static String getTomorrowDateId() {
        Calendar cal = Calendar.getInstance();
        cal.add(Calendar.DAY_OF_MONTH, 1);
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(cal.getTime());
    }

    public static String getShortDateLabel() {
        return new SimpleDateFormat("EEE, MMM d", Locale.US).format(new Date()).toUpperCase(Locale.US);
    }

    private static String formatTime24To12(String hhmm) {
        if (hhmm == null || hhmm.trim().isEmpty()) return "";
        try {
            String[] parts = hhmm.trim().split(":");
            if (parts.length < 2) return hhmm.trim();
            int h = Integer.parseInt(parts[0]);
            int m = Integer.parseInt(parts[1]);
            String period = h >= 12 ? "PM" : "AM";
            int h12 = h % 12;
            if (h12 == 0) h12 = 12;
            return String.format(Locale.US, "%d:%02d %s", h12, m, period);
        } catch (Exception ignored) {
            return hhmm.trim();
        }
    }

    private static String getEventEmoji(String title, boolean isBirthday, boolean isHoliday) {
        if (isBirthday) return "\\uD83C\\uDF82";
        if (isHoliday) {
            String lower = title == null ? "" : title.toLowerCase(Locale.US);
            if (lower.contains("poya")) return "\\uD83C\\uDF15";
            if (lower.contains("christmas")) return "\\uD83C\\uDF84";
            if (lower.contains("deepavali") || lower.contains("diwali")) return "\\uD83E\\uDE94";
            return "\\uD83C\\uDF89";
        }
        return "\\uD83D\\uDCC5";
    }

    private static void addUniqueEventLabel(
        Map<String, List<String>> byDate,
        Map<String, List<String>> normalizedByDate,
        String dateId,
        String emoji,
        String title
    ) {
        if (dateId == null || title == null) return;
        String cleanTitle = title.trim();
        if (cleanTitle.isEmpty()) return;
        String norm = cleanTitle.toLowerCase(Locale.US);

        List<String> norms = normalizedByDate.get(dateId);
        if (norms == null) {
            norms = new ArrayList<>();
            normalizedByDate.put(dateId, norms);
        }
        for (String existing : norms) {
            if (existing.equals(norm) || existing.contains(norm) || norm.contains(existing)) {
                return;
            }
        }
        norms.add(norm);

        List<String> labels = byDate.get(dateId);
        if (labels == null) {
            labels = new ArrayList<>();
            byDate.put(dateId, labels);
        }
        labels.add(emoji + " " + cleanTitle);
    }

    private static Map<String, List<String>> loadTodayTomorrowEvents(
        Context context,
        SharedPreferences prefs,
        String todayId,
        String tomorrowId
    ) {
        Map<String, List<String>> byDate = new HashMap<>();
        Map<String, List<String>> normalizedByDate = new HashMap<>();
        byDate.put(todayId, new ArrayList<String>());
        byDate.put(tomorrowId, new ArrayList<String>());

        // 1. Built-in / OTA-synced Sri Lanka holidays
        try {
            JSONObject holidayNamesObj = new JSONObject(prefs.getString(KEY_HOLIDAY_NAMES_MAP, "{}"));
            String todayHoliday = holidayNamesObj.optString(todayId, "");
            if (!todayHoliday.trim().isEmpty()) {
                addUniqueEventLabel(
                    byDate,
                    normalizedByDate,
                    todayId,
                    getEventEmoji(todayHoliday, false, true),
                    todayHoliday
                );
            }
            String tomorrowHoliday = holidayNamesObj.optString(tomorrowId, "");
            if (!tomorrowHoliday.trim().isEmpty()) {
                addUniqueEventLabel(
                    byDate,
                    normalizedByDate,
                    tomorrowId,
                    getEventEmoji(tomorrowHoliday, false, true),
                    tomorrowHoliday
                );
            }
        } catch (Exception ignored) {
            // Keep widget responsive if holiday cache is malformed
        }

        // 2. Native Android CalendarContract events (Holidays, Birthdays, Personal Events)
        if (context == null || ContextCompat.checkSelfPermission(context, Manifest.permission.READ_CALENDAR)
                != PackageManager.PERMISSION_GRANTED) {
            return byDate;
        }

        Cursor cursor = null;
        try {
            Calendar startCal = Calendar.getInstance();
            startCal.set(Calendar.HOUR_OF_DAY, 0);
            startCal.set(Calendar.MINUTE, 0);
            startCal.set(Calendar.SECOND, 0);
            startCal.set(Calendar.MILLISECOND, 0);
            long rangeStartMs = startCal.getTimeInMillis() - 86400000L;

            Calendar endCal = (Calendar) startCal.clone();
            endCal.add(Calendar.DAY_OF_MONTH, 1);
            endCal.set(Calendar.HOUR_OF_DAY, 23);
            endCal.set(Calendar.MINUTE, 59);
            endCal.set(Calendar.SECOND, 59);
            endCal.set(Calendar.MILLISECOND, 999);
            long rangeEndMs = endCal.getTimeInMillis() + 86400000L;

            Uri.Builder builder = CalendarContract.Instances.CONTENT_URI.buildUpon();
            ContentUris.appendId(builder, rangeStartMs);
            ContentUris.appendId(builder, rangeEndMs);

            String[] projection = new String[] {
                CalendarContract.Instances.TITLE,
                CalendarContract.Instances.BEGIN,
                CalendarContract.Instances.END,
                CalendarContract.Instances.ALL_DAY,
                CalendarContract.Instances.CALENDAR_DISPLAY_NAME,
                CalendarContract.Calendars.ACCOUNT_TYPE,
                CalendarContract.Instances.OWNER_ACCOUNT
            };

            cursor = context.getContentResolver().query(
                builder.build(),
                projection,
                CalendarContract.Instances.VISIBLE + " = 1",
                null,
                CalendarContract.Instances.BEGIN + " ASC"
            );
            if (cursor == null) return byDate;

            int idxTitle = cursor.getColumnIndex(CalendarContract.Instances.TITLE);
            int idxBegin = cursor.getColumnIndex(CalendarContract.Instances.BEGIN);
            int idxEnd = cursor.getColumnIndex(CalendarContract.Instances.END);
            int idxAllDay = cursor.getColumnIndex(CalendarContract.Instances.ALL_DAY);
            int idxCalName = cursor.getColumnIndex(CalendarContract.Instances.CALENDAR_DISPLAY_NAME);
            int idxAcctType = cursor.getColumnIndex(CalendarContract.Calendars.ACCOUNT_TYPE);
            int idxOwner = cursor.getColumnIndex(CalendarContract.Instances.OWNER_ACCOUNT);

            SimpleDateFormat localFmt = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
            SimpleDateFormat utcFmt = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
            TimeZone utcTz = TimeZone.getTimeZone("UTC");
            utcFmt.setTimeZone(utcTz);

            while (cursor.moveToNext()) {
                String rawTitle = idxTitle >= 0 ? cursor.getString(idxTitle) : "";
                String title = rawTitle == null ? "" : rawTitle.trim();
                if (title.isEmpty()) continue;

                long beginMs = idxBegin >= 0 ? cursor.getLong(idxBegin) : 0L;
                long endMs = idxEnd >= 0 ? cursor.getLong(idxEnd) : beginMs;
                boolean allDay = idxAllDay >= 0 && cursor.getInt(idxAllDay) == 1;
                String rawCal = idxCalName >= 0 ? cursor.getString(idxCalName) : "";
                String rawAcct = idxAcctType >= 0 ? cursor.getString(idxAcctType) : "";
                String rawOwner = idxOwner >= 0 ? cursor.getString(idxOwner) : "";

                String lowerTitle = title.toLowerCase(Locale.US);
                String lowerCal = rawCal == null ? "" : rawCal.toLowerCase(Locale.US);
                String lowerAcct = rawAcct == null ? "" : rawAcct.toLowerCase(Locale.US);
                String lowerOwner = rawOwner == null ? "" : rawOwner.toLowerCase(Locale.US);

                boolean isBirthday =
                    lowerCal.contains("birthday")
                    || lowerCal.contains("contacts")
                    || lowerAcct.contains("contacts")
                    || lowerOwner.contains("contacts")
                    || lowerTitle.contains("birthday")
                    || lowerTitle.contains("b'day")
                    || lowerTitle.contains("bday");

                boolean isHoliday =
                    !isBirthday && (
                        lowerCal.contains("holiday")
                        || lowerCal.contains("poya")
                        || lowerCal.contains("public holiday")
                        || lowerTitle.contains("holiday")
                        || lowerTitle.contains("poya")
                        || lowerTitle.contains("independence day")
                        || lowerTitle.contains("christmas")
                        || lowerTitle.contains("good friday")
                        || lowerTitle.contains("new year")
                        || lowerTitle.contains("deepavali")
                        || lowerTitle.contains("diwali")
                        || lowerTitle.contains("thai pongal")
                        || lowerTitle.contains("vesak")
                        || lowerTitle.contains("ramazan")
                        || lowerTitle.contains("id-ul")
                        || lowerTitle.contains("milad")
                    );

                String emoji = getEventEmoji(title, isBirthday, isHoliday);
                long effectiveEndMs = (endMs > beginMs) ? (endMs - 1L) : beginMs;

                if (allDay) {
                    Calendar stepCal = Calendar.getInstance(utcTz);
                    stepCal.setTimeInMillis(beginMs);
                    stepCal.set(Calendar.HOUR_OF_DAY, 0);
                    stepCal.set(Calendar.MINUTE, 0);
                    stepCal.set(Calendar.SECOND, 0);
                    stepCal.set(Calendar.MILLISECOND, 0);

                    Calendar spanEnd = Calendar.getInstance(utcTz);
                    spanEnd.setTimeInMillis(effectiveEndMs);
                    spanEnd.set(Calendar.HOUR_OF_DAY, 0);
                    spanEnd.set(Calendar.MINUTE, 0);
                    spanEnd.set(Calendar.SECOND, 0);
                    spanEnd.set(Calendar.MILLISECOND, 0);

                    int guard = 0;
                    while (stepCal.getTimeInMillis() <= spanEnd.getTimeInMillis() && guard < 35) {
                        String dStr = utcFmt.format(stepCal.getTime());
                        if (todayId.equals(dStr) || tomorrowId.equals(dStr)) {
                            addUniqueEventLabel(byDate, normalizedByDate, dStr, emoji, title);
                        }
                        stepCal.add(Calendar.DAY_OF_MONTH, 1);
                        guard++;
                    }
                } else {
                    Calendar stepCal = Calendar.getInstance();
                    stepCal.setTimeInMillis(beginMs);
                    stepCal.set(Calendar.HOUR_OF_DAY, 0);
                    stepCal.set(Calendar.MINUTE, 0);
                    stepCal.set(Calendar.SECOND, 0);
                    stepCal.set(Calendar.MILLISECOND, 0);

                    Calendar spanEnd = Calendar.getInstance();
                    spanEnd.setTimeInMillis(effectiveEndMs);
                    spanEnd.set(Calendar.HOUR_OF_DAY, 0);
                    spanEnd.set(Calendar.MINUTE, 0);
                    spanEnd.set(Calendar.SECOND, 0);
                    spanEnd.set(Calendar.MILLISECOND, 0);

                    int guard = 0;
                    while (stepCal.getTimeInMillis() <= spanEnd.getTimeInMillis() && guard < 35) {
                        String dStr = localFmt.format(stepCal.getTime());
                        if (todayId.equals(dStr) || tomorrowId.equals(dStr)) {
                            addUniqueEventLabel(byDate, normalizedByDate, dStr, emoji, title);
                        }
                        stepCal.add(Calendar.DAY_OF_MONTH, 1);
                        guard++;
                    }
                }
            }
        } catch (Exception ignored) {
            // Keep widget responsive if calendar query fails
        } finally {
            if (cursor != null) {
                cursor.close();
            }
        }

        return byDate;
    }

    private static String joinStrings(List<String> items, String delimiter) {
        if (items == null || items.isEmpty()) return "";
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < items.size(); i++) {
            if (i > 0) sb.append(delimiter);
            sb.append(items.get(i));
        }
        return sb.toString();
    }

    private static String buildAttendanceSummary(String status, String inTimeRaw, String outTimeRaw) {
        if (status == null || status.trim().isEmpty()) return "";
        String s = status.trim();
        if ("Full Day Leave".equalsIgnoreCase(s) || "Leave".equalsIgnoreCase(s)) {
            return "Leave";
        }
        if ("Holiday".equalsIgnoreCase(s)) {
            return "Holiday";
        }
        String inLabel = formatTime24To12(inTimeRaw);
        String outLabel = formatTime24To12(outTimeRaw);
        if (!inLabel.isEmpty() || !outLabel.isEmpty()) {
            String timePart = "In: " + (inLabel.isEmpty() ? "--:--" : inLabel)
                + " \\u2022 Out: " + (outLabel.isEmpty() ? "--:--" : outLabel);
            if ("Present".equalsIgnoreCase(s)) {
                return timePart;
            }
            return s + " \\u2022 " + timePart;
        }
        return s;
    }

    public static int getStatusColor(String status, boolean isLate) {
        return getStatusColor(status, isLate, false);
    }

    public static int getStatusColor(String status, boolean isLate, boolean isLight) {
        if (status == null || status.trim().isEmpty()) {
            return Color.parseColor(isLight ? "#475569" : "#94A3B8");
        }
        String s = status.trim();
        if ("Present".equalsIgnoreCase(s)) {
            if (isLate) return Color.parseColor(isLight ? "#0284C7" : "#06B6D4");
            return Color.parseColor(isLight ? "#047857" : "#00FF88");
        }
        if ("Full Day Leave".equalsIgnoreCase(s) || "Leave".equalsIgnoreCase(s)) {
            return Color.parseColor(isLight ? "#DC2626" : "#FF4444");
        }
        if ("Holiday".equalsIgnoreCase(s)) {
            return Color.parseColor(isLight ? "#9333EA" : "#A855F7");
        }
        if (s.toLowerCase(Locale.US).contains("half") || s.toLowerCase(Locale.US).contains("short")) {
            return Color.parseColor(isLight ? "#D97706" : "#FFAA00");
        }
        return Color.parseColor(isLight ? "#475569" : "#94A3B8");
    }

    public static int getStatusPillBgRes(String status, boolean isLate, boolean isLight) {
        if (status == null || status.trim().isEmpty()) {
            return isLight ? R.drawable.widget_schedule_pill_muted_light : R.drawable.widget_schedule_pill_muted_dark;
        }
        String s = status.trim();
        if ("Present".equalsIgnoreCase(s)) {
            if (isLate) {
                return isLight ? R.drawable.widget_schedule_pill_cyan_light : R.drawable.widget_schedule_pill_cyan_dark;
            }
            return isLight ? R.drawable.widget_schedule_pill_green_light : R.drawable.widget_schedule_pill_green_dark;
        }
        if ("Full Day Leave".equalsIgnoreCase(s) || "Leave".equalsIgnoreCase(s)) {
            return isLight ? R.drawable.widget_schedule_pill_red_light : R.drawable.widget_schedule_pill_red_dark;
        }
        if ("Holiday".equalsIgnoreCase(s)) {
            return isLight ? R.drawable.widget_schedule_pill_purple_light : R.drawable.widget_schedule_pill_purple_dark;
        }
        if (s.toLowerCase(Locale.US).contains("half") || s.toLowerCase(Locale.US).contains("short")) {
            return isLight ? R.drawable.widget_schedule_pill_amber_light : R.drawable.widget_schedule_pill_amber_dark;
        }
        return isLight ? R.drawable.widget_schedule_pill_muted_light : R.drawable.widget_schedule_pill_muted_dark;
    }

    private static int getStatusPriority(String status, boolean isLate) {
        if (status == null || status.trim().isEmpty()) return 0;
        String s = status.trim();
        if ("Full Day Leave".equalsIgnoreCase(s) || "Leave".equalsIgnoreCase(s)) return 4;
        if ("Present".equalsIgnoreCase(s)) return isLate ? 3 : 1;
        if (s.toLowerCase(Locale.US).contains("half") || s.toLowerCase(Locale.US).contains("short")) return 2;
        if ("Holiday".equalsIgnoreCase(s)) return 1;
        return 0;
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
        boolean isLight = "light".equalsIgnoreCase(prefs.getString(KEY_THEME, "dark"));
        String today = getTodayDateId();
        String tomorrow = getTomorrowDateId();
        String savedDate = prefs.getString(KEY_DATE_ID, "");
        String status = "";
        boolean isLate = false;
        String inTime = "";
        String outTime = "";
        if (today.equals(savedDate)) {
            status = prefs.getString(KEY_STATUS, "");
            isLate = prefs.getBoolean(KEY_IS_LATE, false);
            inTime = prefs.getString(KEY_IN_TIME, "");
            outTime = prefs.getString(KEY_OUT_TIME, "");
        }

        // Fallback across all job profiles so the unified clock widget reflects today's status and times from any job
        if (status == null || status.trim().isEmpty()) {
            int bestPriority = -1;
            try {
                JSONObject allMapObj = new JSONObject(prefs.getString(KEY_ALL_RECORDS_MAP, "{}"));
                Iterator<String> jobKeys = allMapObj.keys();
                while (jobKeys.hasNext()) {
                    String jobId = jobKeys.next();
                    JSONObject jobRecords = allMapObj.optJSONObject(jobId);
                    if (jobRecords == null) continue;
                    JSONObject dayObj = jobRecords.optJSONObject(today);
                    if (dayObj == null) continue;
                    String s = dayObj.optString("status", "");
                    boolean l = dayObj.optBoolean("isLate", false);
                    int p = getStatusPriority(s, l);
                    if (p > bestPriority && !s.trim().isEmpty()) {
                        bestPriority = p;
                        status = s;
                        isLate = l;
                        inTime = dayObj.optString("inTime", "");
                        outTime = dayObj.optString("outTime", "");
                    }
                }
            } catch (Exception ignored) {
                // Ignore malformed cached map
            }
        }

        if (status == null || status.trim().isEmpty()) {
            try {
                JSONObject recordsObj = new JSONObject(prefs.getString(KEY_RECORDS_MAP, "{}"));
                JSONObject dayObj = recordsObj.optJSONObject(today);
                if (dayObj != null) {
                    status = dayObj.optString("status", "");
                    isLate = dayObj.optBoolean("isLate", false);
                    inTime = dayObj.optString("inTime", "");
                    outTime = dayObj.optString("outTime", "");
                }
            } catch (Exception ignored) {
                // Ignore malformed cached map
            }
        }

        Map<String, List<String>> upcomingEvents = loadTodayTomorrowEvents(context, prefs, today, tomorrow);
        List<String> todayEvents = upcomingEvents.get(today);
        List<String> tomorrowEvents = upcomingEvents.get(tomorrow);

        String attendanceSummary = buildAttendanceSummary(status, inTime, outTime);
        String todayEventsText = joinStrings(todayEvents, " \\u2022 ");
        String todayLine;
        boolean hasTodayInfo = true;
        if (!attendanceSummary.isEmpty() && !todayEventsText.isEmpty()) {
            todayLine = attendanceSummary + " \\u2022 " + todayEventsText;
        } else if (!attendanceSummary.isEmpty()) {
            todayLine = attendanceSummary;
        } else if (!todayEventsText.isEmpty()) {
            todayLine = todayEventsText;
        } else {
            todayLine = "Today: No log";
            hasTodayInfo = false;
        }

        String tomorrowEventsText = joinStrings(tomorrowEvents, " \\u2022 ");
        boolean hasTomorrowEvents = !tomorrowEventsText.isEmpty();
        String tomorrowLine = hasTomorrowEvents
            ? ("Tomorrow: " + tomorrowEventsText)
            : "Tomorrow: No events";

        int dotColor = getStatusColor(status, isLate, isLight);
        int pillBgRes = getStatusPillBgRes(status, isLate, isLight);
        String shortTag = getShortStatusTag(status, isLate);

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_worktrack_quick);
        views.setInt(
            R.id.widget_root,
            "setBackgroundResource",
            isLight ? R.drawable.widget_bg_light : R.drawable.widget_bg_dark
        );
        views.setViewVisibility(R.id.widget_analog_clock_dark, isLight ? View.GONE : View.VISIBLE);
        views.setViewVisibility(R.id.widget_analog_clock_light, isLight ? View.VISIBLE : View.GONE);

        views.setTextColor(R.id.widget_time_clock, Color.parseColor(isLight ? "#0F172A" : "#F8FAFC"));
        views.setTextViewText(R.id.widget_date_text, getShortDateLabel());
        views.setTextColor(R.id.widget_date_text, Color.parseColor(isLight ? "#045D32" : "#CBD5E1"));

        views.setInt(R.id.widget_status_pill, "setBackgroundResource", pillBgRes);
        views.setTextViewText(R.id.widget_status_text, shortTag);
        views.setTextColor(R.id.widget_status_text, dotColor);
        views.setInt(R.id.widget_status_dot, "setColorFilter", dotColor);

        views.setInt(
            R.id.widget_divider,
            "setBackgroundColor",
            Color.parseColor(isLight ? "#5900C96B" : "#4D00FF88")
        );

        views.setTextViewText(R.id.widget_today_summary, todayLine);
        views.setTextColor(
            R.id.widget_today_summary,
            Color.parseColor(
                hasTodayInfo
                    ? (isLight ? "#0F172A" : "#F1F5F9")
                    : (isLight ? "#475569" : "#94A3B8")
            )
        );

        views.setTextViewText(R.id.widget_tomorrow_summary, tomorrowLine);
        views.setTextColor(
            R.id.widget_tomorrow_summary,
            Color.parseColor(
                hasTomorrowEvents
                    ? (isLight ? "#047857" : "#A7F3D0")
                    : (isLight ? "#64748B" : "#94A3B8")
            )
        );

        Intent intent = new Intent(context, QuickLogWidgetActivity.class);
        intent.putExtra(QuickLogWidgetActivity.EXTRA_SELECTED_DATE, today);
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
    public static final String EXTRA_SELECTED_DATE = "selected_date";

    private SharedPreferences prefs;
    private String todayId;
    private String selectedDateId;
    private boolean isLight = false;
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
            ? (previewLate
                ? Color.parseColor(isLight ? "#0284C7" : "#06B6D4")
                : Color.parseColor(isLight ? "#475569" : "#94A3B8"))
            : WorkTrackQuickWidget.getStatusColor(currentStatus, previewLate, isLight);

        String statusText;
        if (currentStatus == null || currentStatus.isEmpty()) {
            statusText = previewLate
                ? "Not logged yet  •  In time is after " + formatDisplayTime(shiftInTime) + " (Late)"
                : "Not logged yet  •  Shift starts " + formatDisplayTime(shiftInTime);
        } else {
            statusText = currentStatus + (previewLate ? " (Late)" : "")
                + "  •  " + formatDisplayTime(selectedInTime)
                + " → " + formatDisplayTime(selectedOutTime);
        }
        summaryView.setText(statusText);
        summaryView.setTextColor(statusColor);

        GradientDrawable summaryBg = new GradientDrawable();
        summaryBg.setColor(Color.parseColor(isLight ? "#14047857" : "#18FFFFFF"));
        summaryBg.setCornerRadius(dp(10));
        summaryBg.setStroke(dp(1), (statusColor & 0x00FFFFFF) | 0x55000000);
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
        bg.setColor(Color.parseColor(isLight ? "#2000C96B" : "#1400FF88"));
        bg.setCornerRadius(dp(12));
        bg.setStroke(
            dp(1),
            Color.parseColor(
                isInTime
                    ? (isLight ? "#6600C96B" : "#5500FF88")
                    : (isLight ? "#660284C7" : "#5506B6D4")
            )
        );
        pill.setBackground(bg);

        TextView label = new TextView(this);
        label.setText(caption);
        label.setTextColor(Color.parseColor(isLight ? "#475569" : "#94A3B8"));
        label.setTextSize(TypedValue.COMPLEX_UNIT_SP, 10);
        label.setTypeface(Typeface.DEFAULT_BOLD);
        pill.addView(label);

        TextView value = new TextView(this);
        value.setText(formatDisplayTime(hhmm));
        value.setTextColor(
            Color.parseColor(
                isInTime
                    ? (isLight ? "#047857" : "#00FF88")
                    : (isLight ? "#0284C7" : "#06B6D4")
            )
        );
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
        isLight = "light".equalsIgnoreCase(prefs.getString(WorkTrackQuickWidget.KEY_THEME, "dark"));
        todayId = WorkTrackQuickWidget.getTodayDateId();

        String extraDate = getIntent() != null ? getIntent().getStringExtra(EXTRA_SELECTED_DATE) : null;
        if (extraDate != null && extraDate.matches("\\\\d{4}-\\\\d{2}-\\\\d{2}")) {
            selectedDateId = extraDate;
        } else {
            selectedDateId = todayId;
        }

        shiftInTime = prefs.getString(WorkTrackQuickWidget.KEY_SHIFT_IN, "08:30");
        shiftOutTime = prefs.getString(WorkTrackQuickWidget.KEY_SHIFT_OUT, "17:00");
        String company = prefs.getString(WorkTrackQuickWidget.KEY_COMPANY, "WorkTrack");

        try {
            String rawMap = prefs.getString(WorkTrackQuickWidget.KEY_RECORDS_MAP, "{}");
            JSONObject mapObj = new JSONObject(rawMap);
            JSONObject dayObj = mapObj.optJSONObject(selectedDateId);
            if (dayObj != null) {
                currentStatus = dayObj.optString("status", "");
                currentIsLate = dayObj.optBoolean("isLate", false);
                currentInTime = dayObj.optString("inTime", "");
                currentOutTime = dayObj.optString("outTime", "");
            }
        } catch (Exception ignored) {
            // Fall back to today keys below if available
        }

        if (selectedDateId.equals(todayId)) {
            String savedDate = prefs.getString(WorkTrackQuickWidget.KEY_DATE_ID, "");
            if (todayId.equals(savedDate)) {
                if (currentStatus == null || currentStatus.isEmpty()) {
                    currentStatus = prefs.getString(WorkTrackQuickWidget.KEY_STATUS, "");
                    currentIsLate = prefs.getBoolean(WorkTrackQuickWidget.KEY_IS_LATE, false);
                }
                if (currentInTime == null || currentInTime.isEmpty()) {
                    currentInTime = prefs.getString(WorkTrackQuickWidget.KEY_IN_TIME, "");
                }
                if (currentOutTime == null || currentOutTime.isEmpty()) {
                    currentOutTime = prefs.getString(WorkTrackQuickWidget.KEY_OUT_TIME, "");
                }
            }
        }

        String holidayName = WorkTrackCalendarWidget.getHolidayName(this, selectedDateId);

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
            lp.dimAmount = 0.5f;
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
        cardBg.setColor(Color.parseColor(isLight ? "#F2E8FBF1" : "#EC06110C"));
        cardBg.setCornerRadius(dp(20));
        cardBg.setStroke(dp(1), Color.parseColor(isLight ? "#CC00C96B" : "#AA00FF88"));
        card.setBackground(cardBg);

        LinearLayout header = new LinearLayout(this);
        header.setOrientation(LinearLayout.HORIZONTAL);
        header.setGravity(Gravity.CENTER_VERTICAL);

        LinearLayout titleCol = new LinearLayout(this);
        titleCol.setOrientation(LinearLayout.VERTICAL);
        titleCol.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        TextView brand = new TextView(this);
        brand.setText("WorkTrack Quick Log");
        brand.setTextColor(Color.parseColor(isLight ? "#047857" : "#00FF88"));
        brand.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        brand.setTypeface(Typeface.DEFAULT_BOLD);
        titleCol.addView(brand);

        String prettyDate = selectedDateId;
        try {
            Date parsedDate = new SimpleDateFormat("yyyy-MM-dd", Locale.US).parse(selectedDateId);
            if (parsedDate != null) {
                prettyDate = new SimpleDateFormat("EEE, MMM d, yyyy", Locale.US).format(parsedDate);
            }
        } catch (Exception ignored) {
            prettyDate = selectedDateId;
        }

        TextView dateTitle = new TextView(this);
        dateTitle.setText(prettyDate + (company != null && !company.isEmpty() ? "  •  " + company : ""));
        dateTitle.setTextColor(Color.parseColor(isLight ? "#0F172A" : "#F8FAFC"));
        dateTitle.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        dateTitle.setTypeface(Typeface.DEFAULT_BOLD);
        titleCol.addView(dateTitle);

        TextView closeBtn = new TextView(this);
        closeBtn.setText("✕");
        closeBtn.setTextColor(Color.parseColor(isLight ? "#475569" : "#94A3B8"));
        closeBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 18);
        closeBtn.setPadding(dp(10), dp(4), dp(4), dp(4));
        closeBtn.setOnClickListener(v -> finish());

        header.addView(titleCol);
        header.addView(closeBtn);
        card.addView(header);

        if (holidayName != null && !holidayName.trim().isEmpty()) {
            TextView holidayView = new TextView(this);
            holidayView.setText("✦  " + holidayName.trim());
            holidayView.setTextColor(Color.parseColor(isLight ? "#7E22CE" : "#C084FC"));
            holidayView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
            holidayView.setTypeface(Typeface.DEFAULT_BOLD);
            holidayView.setPadding(dp(10), dp(5), dp(10), dp(5));
            GradientDrawable holBg = new GradientDrawable();
            holBg.setColor(Color.parseColor(isLight ? "#1FA855F7" : "#22A855F7"));
            holBg.setCornerRadius(dp(10));
            holBg.setStroke(dp(1), Color.parseColor(isLight ? "#669333EA" : "#66A855F7"));
            holidayView.setBackground(holBg);
            LinearLayout.LayoutParams holLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            );
            holLp.topMargin = dp(8);
            holidayView.setLayoutParams(holLp);
            card.addView(holidayView);
        }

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

        row2.addView(buildActionButton("Present", isLight ? "#2000C96B" : "#1E00FF88", isLight ? "#047857" : "#00FF88", false, v -> {
            saveWidgetLog("status", "Present", selectedInTime, selectedOutTime, "Marked Present");
        }), tripleParams(0));

        row2.addView(buildActionButton("Leave", "#22FF4444", isLight ? "#DC2626" : "#FF6B6B", false, v -> {
            saveWidgetLog("status", "Full Day Leave", selectedInTime, selectedOutTime, "Marked Leave");
        }), tripleParams(1));

        row2.addView(buildActionButton("Holiday", "#22A855F7", isLight ? "#7E22CE" : "#C084FC", false, v -> {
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
        if (selectedDateId.equals(todayId)) {
            editor.putString(WorkTrackQuickWidget.KEY_DATE_ID, todayId);
            editor.putString(WorkTrackQuickWidget.KEY_STATUS, status);
            editor.putBoolean(WorkTrackQuickWidget.KEY_IS_LATE, isLate);
            editor.putString(WorkTrackQuickWidget.KEY_IN_TIME, inTime == null ? "" : inTime);
            editor.putString(WorkTrackQuickWidget.KEY_OUT_TIME, outTime == null ? "" : outTime);
        }

        String activeJobId = prefs.getString(WorkTrackQuickWidget.KEY_ACTIVE_JOB_ID, "");

        try {
            String existing = prefs.getString(WorkTrackQuickWidget.KEY_PENDING_LOGS, "[]");
            JSONArray arr = new JSONArray(existing);
            JSONObject entry = new JSONObject();
            if (activeJobId != null && !activeJobId.trim().isEmpty()) {
                entry.put("jobId", activeJobId.trim());
            }
            entry.put("dateId", selectedDateId);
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
            dayObj.put("inTime", inTime == null ? "" : inTime);
            dayObj.put("outTime", outTime == null ? "" : outTime);
            mapObj.put(selectedDateId, dayObj);
            editor.putString(WorkTrackQuickWidget.KEY_RECORDS_MAP, mapObj.toString());

            if (activeJobId != null && !activeJobId.trim().isEmpty()) {
                String rawAllMap = prefs.getString(WorkTrackQuickWidget.KEY_ALL_RECORDS_MAP, "{}");
                JSONObject allMapObj = new JSONObject(rawAllMap);
                JSONObject jobMapObj = allMapObj.optJSONObject(activeJobId.trim());
                if (jobMapObj == null) {
                    jobMapObj = new JSONObject();
                }
                jobMapObj.put(selectedDateId, dayObj);
                allMapObj.put(activeJobId.trim(), jobMapObj);
                editor.putString(WorkTrackQuickWidget.KEY_ALL_RECORDS_MAP, allMapObj.toString());
            }
        } catch (Exception ignored) {
            // Keep widget responsive even if calendar map update fails
        }

        editor.apply();
        WorkTrackQuickWidget.updateAllWidgets(this);
        WorkTrackCalendarWidget.updateAllWidgets(this);
        WorkTrackScheduleWidget.updateAllWidgets(this);
        Toast.makeText(this, "WorkTrack (" + selectedDateId + "): " + toastMessage + (isLate ? " (Late)" : ""), Toast.LENGTH_SHORT).show();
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
    public void syncTheme(PluginCall call) {
        Context context = getContext();
        if (context == null) {
            call.resolve();
            return;
        }
        String rawTheme = call.getString("theme", "dark");
        String theme = "light".equalsIgnoreCase(rawTheme) ? "light" : "dark";
        SharedPreferences prefs = context.getSharedPreferences(
            WorkTrackQuickWidget.PREFS_NAME,
            Context.MODE_PRIVATE
        );
        prefs.edit().putString(WorkTrackQuickWidget.KEY_THEME, theme).apply();
        WorkTrackQuickWidget.updateAllWidgets(context);
        WorkTrackCalendarWidget.updateAllWidgets(context);
        WorkTrackScheduleWidget.updateAllWidgets(context);
        call.resolve();
    }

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
        SharedPreferences.Editor editor = prefs.edit()
            .putString(WorkTrackQuickWidget.KEY_DATE_ID, call.getString("dateId", WorkTrackQuickWidget.getTodayDateId()))
            .putString(WorkTrackQuickWidget.KEY_STATUS, call.getString("status", ""))
            .putBoolean(WorkTrackQuickWidget.KEY_IS_LATE, Boolean.TRUE.equals(call.getBoolean("isLate", false)))
            .putString(WorkTrackQuickWidget.KEY_IN_TIME, call.getString("inTime", ""))
            .putString(WorkTrackQuickWidget.KEY_OUT_TIME, call.getString("outTime", ""))
            .putString(WorkTrackQuickWidget.KEY_SHIFT_IN, call.getString("shiftInTime", "08:30"))
            .putString(WorkTrackQuickWidget.KEY_SHIFT_OUT, call.getString("shiftOutTime", "17:00"))
            .putString(WorkTrackQuickWidget.KEY_COMPANY, call.getString("companyName", "WorkTrack"));
        String rawTheme = call.getString("theme");
        if (rawTheme != null && !rawTheme.trim().isEmpty()) {
            editor.putString(WorkTrackQuickWidget.KEY_THEME, "light".equalsIgnoreCase(rawTheme.trim()) ? "light" : "dark");
        }
        editor.apply();

        WorkTrackQuickWidget.updateAllWidgets(context);
        WorkTrackCalendarWidget.updateAllWidgets(context);
        WorkTrackScheduleWidget.updateAllWidgets(context);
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
        String allRecordsJson = call.getString("allRecordsJson");
        if (allRecordsJson != null && !allRecordsJson.trim().isEmpty()) {
            editor.putString(WorkTrackQuickWidget.KEY_ALL_RECORDS_MAP, allRecordsJson);
        }
        String jobsJson = call.getString("jobsJson");
        if (jobsJson != null && !jobsJson.trim().isEmpty()) {
            editor.putString(WorkTrackQuickWidget.KEY_JOBS_LIST, jobsJson);
        }
        String activeJobId = call.getString("activeJobId");
        if (activeJobId != null && !activeJobId.trim().isEmpty()) {
            editor.putString(WorkTrackQuickWidget.KEY_ACTIVE_JOB_ID, activeJobId.trim());
        }
        String holidaysJson = call.getString("holidaysJson");
        if (holidaysJson != null && !holidaysJson.trim().isEmpty()) {
            editor.putString(WorkTrackQuickWidget.KEY_HOLIDAY_DATES, holidaysJson);
        }
        String holidaysMapJson = call.getString("holidaysMapJson");
        if (holidaysMapJson != null && !holidaysMapJson.trim().isEmpty()) {
            editor.putString(WorkTrackQuickWidget.KEY_HOLIDAY_NAMES_MAP, holidaysMapJson);
        }
        String companyName = call.getString("companyName");
        if (companyName != null && !companyName.trim().isEmpty()) {
            editor.putString(WorkTrackQuickWidget.KEY_COMPANY, companyName);
        }
        String rawTheme = call.getString("theme");
        if (rawTheme != null && !rawTheme.trim().isEmpty()) {
            editor.putString(WorkTrackQuickWidget.KEY_THEME, "light".equalsIgnoreCase(rawTheme.trim()) ? "light" : "dark");
        }
        editor.apply();

        WorkTrackQuickWidget.updateAllWidgets(context);
        WorkTrackCalendarWidget.updateAllWidgets(context);
        WorkTrackScheduleWidget.updateAllWidgets(context);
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

const SRI_LANKA_HOLIDAY_MAP = {
  // Official Sri Lanka Holidays — 2026
  '2026-01-03': 'Duruthu Full Moon Poya Day',
  '2026-01-15': 'Tamil Thai Pongal Day',
  '2026-02-01': 'Nawam Full Moon Poya Day',
  '2026-02-04': 'Independence Day',
  '2026-02-15': 'Maha Sivarathri Day',
  '2026-03-02': 'Medin Full Moon Poya Day',
  '2026-03-21': 'Id-Ul-Fitr (Ramazan Festival Day)',
  '2026-04-01': 'Bak Full Moon Poya Day',
  '2026-04-03': 'Good Friday',
  '2026-04-13': 'Day Prior to Sinhala & Tamil New Year Day',
  '2026-04-14': 'Sinhala & Tamil New Year Day',
  '2026-05-01': 'Vesak Full Moon Poya Day & May Day',
  '2026-05-02': 'Day Following Vesak Full Moon Poya Day',
  '2026-05-28': 'Id-Ul-Alha (Hadji Festival Day)',
  '2026-05-30': 'Adhi Poson Full Moon Poya Day',
  '2026-06-29': 'Poson Full Moon Poya Day',
  '2026-07-29': 'Esala Full Moon Poya Day',
  '2026-08-26': "Milad-Un-Nabi (Holy Prophet's Birthday)",
  '2026-08-27': 'Nikini Full Moon Poya Day',
  '2026-09-26': 'Binara Full Moon Poya Day',
  '2026-10-25': 'Vap Full Moon Poya Day',
  '2026-11-08': 'Deepavali Festival Day',
  '2026-11-24': 'Il Full Moon Poya Day',
  '2026-12-23': 'Unduvap Full Moon Poya Day',
  '2026-12-25': 'Christmas Day',
  // Official Sri Lanka Holidays — 2027
  '2027-01-15': 'Tamil Thai Pongal Day',
  '2027-01-22': 'Duruthu Full Moon Poya Day',
  '2027-02-04': 'Independence Day',
  '2027-02-20': 'Navam Full Moon Poya Day',
  '2027-03-06': 'Maha Sivarathri Day',
  '2027-03-10': 'Id-Ul-Fitr (Ramazan Festival Day)',
  '2027-03-22': 'Medin Full Moon Poya Day',
  '2027-03-26': 'Good Friday',
  '2027-04-13': 'Day Prior to Sinhala & Tamil New Year Day',
  '2027-04-14': 'Sinhala & Tamil New Year Day',
  '2027-04-20': 'Bak Full Moon Poya Day',
  '2027-05-01': "May Day (International Workers' Day)",
  '2027-05-17': 'Id-Ul-Alha (Hadji Festival Day)',
  '2027-05-19': 'Vesak Full Moon Poya Day',
  '2027-05-20': 'Day Following Vesak Full Moon Poya Day',
  '2027-06-18': 'Poson Full Moon Poya Day',
  '2027-07-18': 'Esala Full Moon Poya Day',
  '2027-08-15': "Milad-Un-Nabi (Holy Prophet's Birthday)",
  '2027-08-16': 'Nikini Full Moon Poya Day',
  '2027-09-15': 'Binara Full Moon Poya Day',
  '2027-10-15': 'Vap Full Moon Poya Day',
  '2027-10-28': 'Deepavali Festival Day',
  '2027-11-13': 'Il Full Moon Poya Day',
  '2027-12-13': 'Unduvap Full Moon Poya Day',
  '2027-12-25': 'Christmas Day',
};

function buildHolidayMapPutStatements() {
  return Object.entries(SRI_LANKA_HOLIDAY_MAP)
    .map(([d, name]) => `        SRI_LANKA_HOLIDAY_NAMES.put("${d}", "${name.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}");`)
    .join('\n');
}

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

import android.Manifest;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.ContentUris;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.graphics.Color;
import android.net.Uri;
import android.provider.CalendarContract;
import android.view.View;
import android.widget.RemoteViews;
import androidx.core.content.ContextCompat;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Iterator;
import java.util.LinkedHashSet;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TimeZone;
import org.json.JSONArray;
import org.json.JSONObject;

public class WorkTrackCalendarWidget extends AppWidgetProvider {
    public static final String ACTION_PREV_MONTH = "com.worktrack.proattendance2026.ACTION_WIDGET_PREV_MONTH";
    public static final String ACTION_NEXT_MONTH = "com.worktrack.proattendance2026.ACTION_WIDGET_NEXT_MONTH";

    private static final int COLOR_SUNDAY = Color.parseColor("#EF4444");
    private static final int COLOR_ACCENT_DARK = Color.parseColor("#00FF88");
    private static final int COLOR_ACCENT_LIGHT = Color.parseColor("#047857");
    private static final int COLOR_TEXT_DARK = Color.parseColor("#F8FAFC");
    private static final int COLOR_TEXT_LIGHT = Color.parseColor("#0F172A");
    private static final int COLOR_MUTED_DARK = Color.parseColor("#94A3B8");
    private static final int COLOR_MUTED_LIGHT = Color.parseColor("#334155");

    private static final Map<String, String> SRI_LANKA_HOLIDAY_NAMES = new HashMap<>();
    static {
${buildHolidayMapPutStatements()}
    }

    private static final int[] HEADER_IDS = {
        R.id.cal_hdr_0, R.id.cal_hdr_1, R.id.cal_hdr_2, R.id.cal_hdr_3,
        R.id.cal_hdr_4, R.id.cal_hdr_5, R.id.cal_hdr_6
    };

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

    private static final int[] EMOJI_IDS = {
${buildJavaIdArray('cal_emoji', 42)}
    };

    public static String getHolidayEmoji(String name) {
        if (name == null || name.trim().isEmpty()) return "\uD83C\uDF89";
        String lower = name.toLowerCase(Locale.US);
        if (lower.contains("poya")) return "\uD83C\uDF15";
        if (lower.contains("christmas")) return "\uD83C\uDF84";
        if (lower.contains("deepavali") || lower.contains("diwali")) return "\uD83E\uDE94";
        return "\uD83C\uDF89";
    }

    private static String getHolidayNameFromPrefs(SharedPreferences prefs, String dateId) {
        if (dateId == null || dateId.trim().isEmpty()) return null;
        String key = dateId.trim();
        if (prefs != null) {
            String rawNames = prefs.getString(WorkTrackQuickWidget.KEY_HOLIDAY_NAMES_MAP, "{}");
            try {
                JSONObject namesObj = new JSONObject(rawNames);
                String dynamicName = namesObj.optString(key, "").trim();
                if (!dynamicName.isEmpty()) {
                    return dynamicName;
                }
            } catch (Exception ignored) {
                // Fall back to bundled baseline holiday names
            }
        }
        return SRI_LANKA_HOLIDAY_NAMES.get(key);
    }

    public static String getHolidayName(Context context, String dateId) {
        SharedPreferences prefs = null;
        if (context != null) {
            prefs = context.getSharedPreferences(
                WorkTrackQuickWidget.PREFS_NAME,
                Context.MODE_PRIVATE
            );
        }
        return getHolidayNameFromPrefs(prefs, dateId);
    }

    public static Set<String> getHolidayDateSet(SharedPreferences prefs) {
        Set<String> holidayDates = new HashSet<>(SRI_LANKA_HOLIDAY_NAMES.keySet());
        if (prefs == null) return holidayDates;
        try {
            String rawHolidays = prefs.getString(WorkTrackQuickWidget.KEY_HOLIDAY_DATES, "[]");
            JSONArray holidayArr = new JSONArray(rawHolidays);
            for (int h = 0; h < holidayArr.length(); h++) {
                String d = holidayArr.optString(h, "").trim();
                if (d.length() == 10) {
                    holidayDates.add(d);
                }
            }
        } catch (Exception ignored) {
            // Keep bundled 2026-2027 holiday baseline
        }
        try {
            String rawNames = prefs.getString(WorkTrackQuickWidget.KEY_HOLIDAY_NAMES_MAP, "{}");
            JSONObject namesObj = new JSONObject(rawNames);
            Iterator<String> keys = namesObj.keys();
            while (keys.hasNext()) {
                String k = keys.next();
                if (k != null && k.length() == 10) {
                    holidayDates.add(k);
                }
            }
        } catch (Exception ignored) {
            // Keep bundled 2026-2027 holiday baseline
        }
        return holidayDates;
    }

    private static Map<String, Set<String>> loadDeviceCalendarEmojis(Context context, int year, int month) {
        Map<String, Set<String>> map = new HashMap<>();
        if (context == null) return map;
        if (ContextCompat.checkSelfPermission(context, Manifest.permission.READ_CALENDAR)
                != PackageManager.PERMISSION_GRANTED) {
            return map;
        }

        Cursor cursor = null;
        try {
            Calendar startCal = Calendar.getInstance();
            startCal.set(year, month, 1, 0, 0, 0);
            startCal.set(Calendar.MILLISECOND, 0);
            long monthStartMillis = startCal.getTimeInMillis() - 86400000L;

            Calendar endCal = (Calendar) startCal.clone();
            endCal.set(Calendar.DAY_OF_MONTH, endCal.getActualMaximum(Calendar.DAY_OF_MONTH));
            endCal.set(Calendar.HOUR_OF_DAY, 23);
            endCal.set(Calendar.MINUTE, 59);
            endCal.set(Calendar.SECOND, 59);
            endCal.set(Calendar.MILLISECOND, 999);
            long monthEndMillis = endCal.getTimeInMillis() + 86400000L;

            Uri.Builder builder = CalendarContract.Instances.CONTENT_URI.buildUpon();
            ContentUris.appendId(builder, monthStartMillis);
            ContentUris.appendId(builder, monthEndMillis);

            String[] projection = new String[] {
                CalendarContract.Instances.TITLE,
                CalendarContract.Instances.BEGIN,
                CalendarContract.Instances.END,
                CalendarContract.Instances.ALL_DAY,
                CalendarContract.Instances.CALENDAR_DISPLAY_NAME,
                CalendarContract.Calendars.ACCOUNT_TYPE,
                CalendarContract.Instances.OWNER_ACCOUNT
            };

            // Query across all visible calendars without filtering out Google Contacts / Birthday calendars
            cursor = context.getContentResolver().query(
                builder.build(),
                projection,
                CalendarContract.Instances.VISIBLE + " = 1",
                null,
                CalendarContract.Instances.BEGIN + " ASC"
            );

            if (cursor == null) return map;

            int idxTitle = cursor.getColumnIndex(CalendarContract.Instances.TITLE);
            int idxBegin = cursor.getColumnIndex(CalendarContract.Instances.BEGIN);
            int idxEnd = cursor.getColumnIndex(CalendarContract.Instances.END);
            int idxAllDay = cursor.getColumnIndex(CalendarContract.Instances.ALL_DAY);
            int idxCalName = cursor.getColumnIndex(CalendarContract.Instances.CALENDAR_DISPLAY_NAME);
            int idxAcctType = cursor.getColumnIndex(CalendarContract.Calendars.ACCOUNT_TYPE);
            int idxOwner = cursor.getColumnIndex(CalendarContract.Instances.OWNER_ACCOUNT);

            SimpleDateFormat localFmt = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
            SimpleDateFormat utcFmt = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
            TimeZone utcTz = TimeZone.getTimeZone("UTC");
            utcFmt.setTimeZone(utcTz);
            String monthPrefix = String.format(Locale.US, "%04d-%02d-", year, month + 1);

            while (cursor.moveToNext()) {
                String rawTitle = idxTitle >= 0 ? cursor.getString(idxTitle) : "";
                String title = rawTitle == null ? "" : rawTitle.trim();
                if (title.isEmpty()) continue;

                long beginMs = idxBegin >= 0 ? cursor.getLong(idxBegin) : 0L;
                long endMs = idxEnd >= 0 ? cursor.getLong(idxEnd) : beginMs;
                boolean isAllDay = idxAllDay >= 0 && cursor.getInt(idxAllDay) == 1;
                String rawCalName = idxCalName >= 0 ? cursor.getString(idxCalName) : "";
                String calName = rawCalName == null ? "" : rawCalName.trim();
                String rawAcctType = idxAcctType >= 0 ? cursor.getString(idxAcctType) : "";
                String acctType = rawAcctType == null ? "" : rawAcctType.trim();
                String rawOwner = idxOwner >= 0 ? cursor.getString(idxOwner) : "";
                String ownerAcct = rawOwner == null ? "" : rawOwner.trim();

                String lowerTitle = title.toLowerCase(Locale.US);
                String lowerCal = calName.toLowerCase(Locale.US);
                String lowerAcct = acctType.toLowerCase(Locale.US);
                String lowerOwner = ownerAcct.toLowerCase(Locale.US);

                boolean isBirthday =
                    lowerCal.contains("birthday")
                    || lowerCal.contains("contacts")
                    || lowerAcct.contains("contacts")
                    || lowerOwner.contains("contacts")
                    || lowerTitle.contains("birthday")
                    || lowerTitle.contains("b'day")
                    || lowerTitle.contains("bday");

                boolean isHoliday =
                    !isBirthday && (
                        lowerCal.contains("holiday")
                        || lowerCal.contains("poya")
                        || lowerCal.contains("public holiday")
                        || lowerTitle.contains("holiday")
                        || lowerTitle.contains("poya")
                        || lowerTitle.contains("independence day")
                        || lowerTitle.contains("christmas")
                        || lowerTitle.contains("good friday")
                        || lowerTitle.contains("new year")
                        || lowerTitle.contains("deepavali")
                        || lowerTitle.contains("diwali")
                        || lowerTitle.contains("thai pongal")
                        || lowerTitle.contains("vesak")
                        || lowerTitle.contains("ramazan")
                        || lowerTitle.contains("id-ul")
                        || lowerTitle.contains("milad")
                    );

                String emoji;
                if (isBirthday) {
                    emoji = "\uD83C\uDF82";
                } else if (isHoliday) {
                    emoji = getHolidayEmoji(title);
                } else {
                    emoji = "\uD83D\uDCC5";
                }

                long effectiveEndMs = (endMs > beginMs) ? (endMs - 1L) : beginMs;
                if (isAllDay) {
                    Calendar stepCal = Calendar.getInstance(utcTz);
                    stepCal.setTimeInMillis(beginMs);
                    stepCal.set(Calendar.HOUR_OF_DAY, 0);
                    stepCal.set(Calendar.MINUTE, 0);
                    stepCal.set(Calendar.SECOND, 0);
                    stepCal.set(Calendar.MILLISECOND, 0);

                    Calendar endDayCal = Calendar.getInstance(utcTz);
                    endDayCal.setTimeInMillis(effectiveEndMs);
                    endDayCal.set(Calendar.HOUR_OF_DAY, 0);
                    endDayCal.set(Calendar.MINUTE, 0);
                    endDayCal.set(Calendar.SECOND, 0);
                    endDayCal.set(Calendar.MILLISECOND, 0);

                    int guard = 0;
                    while (stepCal.getTimeInMillis() <= endDayCal.getTimeInMillis() && guard < 62) {
                        String dateStr = utcFmt.format(stepCal.getTime());
                        if (dateStr.startsWith(monthPrefix)) {
                            Set<String> bucket = map.get(dateStr);
                            if (bucket == null) {
                                bucket = new LinkedHashSet<>();
                                map.put(dateStr, bucket);
                            }
                            bucket.add(emoji);
                        }
                        stepCal.add(Calendar.DAY_OF_MONTH, 1);
                        guard++;
                    }
                } else {
                    Calendar stepCal = Calendar.getInstance();
                    stepCal.setTimeInMillis(beginMs);
                    stepCal.set(Calendar.HOUR_OF_DAY, 0);
                    stepCal.set(Calendar.MINUTE, 0);
                    stepCal.set(Calendar.SECOND, 0);
                    stepCal.set(Calendar.MILLISECOND, 0);

                    Calendar endDayCal = Calendar.getInstance();
                    endDayCal.setTimeInMillis(effectiveEndMs);
                    endDayCal.set(Calendar.HOUR_OF_DAY, 0);
                    endDayCal.set(Calendar.MINUTE, 0);
                    endDayCal.set(Calendar.SECOND, 0);
                    endDayCal.set(Calendar.MILLISECOND, 0);

                    int guard = 0;
                    while (stepCal.getTimeInMillis() <= endDayCal.getTimeInMillis() && guard < 62) {
                        String dateStr = localFmt.format(stepCal.getTime());
                        if (dateStr.startsWith(monthPrefix)) {
                            Set<String> bucket = map.get(dateStr);
                            if (bucket == null) {
                                bucket = new LinkedHashSet<>();
                                map.put(dateStr, bucket);
                            }
                            bucket.add(emoji);
                        }
                        stepCal.add(Calendar.DAY_OF_MONTH, 1);
                        guard++;
                    }
                }
            }
        } catch (Exception ignored) {
            // Keep widget resilient if CalendarContract is unavailable
        } finally {
            if (cursor != null) {
                try {
                    cursor.close();
                } catch (Exception ignored) {
                    // Ignore cursor close error
                }
            }
        }
        return map;
    }

    private static PendingIntent buildActionBroadcast(Context context, String action, int requestCode) {
        Intent intent = new Intent(context, WorkTrackCalendarWidget.class);
        intent.setAction(action);
        return PendingIntent.getBroadcast(
            context,
            requestCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    private static int getStatusPriority(String status, boolean isLate) {
        if (status == null || status.trim().isEmpty()) return 0;
        String s = status.trim().toLowerCase(Locale.US);
        if ("holiday".equals(s)) return 0;
        if (s.contains("full") || "leave".equals(s)) return 4;
        if ("present".equals(s) && isLate) return 3;
        if (s.contains("half") || s.contains("short")) return 2;
        if ("present".equals(s)) return 1;
        return 1;
    }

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
        boolean isLight = "light".equalsIgnoreCase(prefs.getString(WorkTrackQuickWidget.KEY_THEME, "dark"));
        String rawRecords = prefs.getString(WorkTrackQuickWidget.KEY_RECORDS_MAP, "{}");
        String rawAllRecords = prefs.getString(WorkTrackQuickWidget.KEY_ALL_RECORDS_MAP, "{}");
        int monthOffset = prefs.getInt(WorkTrackQuickWidget.KEY_WIDGET_MONTH_OFFSET, 0);

        int accentColor = isLight ? COLOR_ACCENT_LIGHT : COLOR_ACCENT_DARK;
        int primaryTextColor = isLight ? COLOR_TEXT_LIGHT : COLOR_TEXT_DARK;
        int mutedTextColor = isLight ? COLOR_MUTED_LIGHT : COLOR_MUTED_DARK;

        JSONObject recordsObj;
        try {
            recordsObj = new JSONObject(rawRecords);
        } catch (Exception ignored) {
            recordsObj = new JSONObject();
        }
        JSONObject allRecordsObj;
        try {
            allRecordsObj = new JSONObject(rawAllRecords);
        } catch (Exception ignored) {
            allRecordsObj = new JSONObject();
        }

        Set<String> holidayDates = getHolidayDateSet(prefs);

        Calendar now = Calendar.getInstance();
        int todayYear = now.get(Calendar.YEAR);
        int todayMonth = now.get(Calendar.MONTH);
        int todayDay = now.get(Calendar.DAY_OF_MONTH);

        Calendar firstDay = (Calendar) now.clone();
        firstDay.set(Calendar.DAY_OF_MONTH, 1);
        if (monthOffset != 0) {
            firstDay.add(Calendar.MONTH, monthOffset);
        }
        int year = firstDay.get(Calendar.YEAR);
        int month = firstDay.get(Calendar.MONTH); // 0-based
        int dow = firstDay.get(Calendar.DAY_OF_WEEK); // 1=Sun..7=Sat
        int mondayOffset = (dow == Calendar.SUNDAY) ? 6 : (dow - Calendar.MONDAY);
        int daysInMonth = firstDay.getActualMaximum(Calendar.DAY_OF_MONTH);

        Map<String, Set<String>> deviceEmojis = loadDeviceCalendarEmojis(context, year, month);

        String monthTitle = new SimpleDateFormat("MMM yyyy", Locale.US)
            .format(firstDay.getTime())
            .toUpperCase(Locale.US);

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_worktrack_calendar);
        views.setInt(
            R.id.cal_widget_root,
            "setBackgroundResource",
            isLight ? R.drawable.widget_calendar_bg_light : R.drawable.widget_calendar_bg_dark
        );
        views.setTextViewText(R.id.cal_month_title, monthTitle);
        views.setTextColor(R.id.cal_month_title, primaryTextColor);
        views.setTextColor(R.id.btn_prev_month, accentColor);
        views.setTextColor(R.id.btn_next_month, accentColor);
        views.setOnClickPendingIntent(
            R.id.btn_prev_month,
            buildActionBroadcast(context, ACTION_PREV_MONTH, 3001)
        );
        views.setOnClickPendingIntent(
            R.id.btn_next_month,
            buildActionBroadcast(context, ACTION_NEXT_MONTH, 3002)
        );

        views.setTextColor(R.id.btn_widget_open_app, accentColor);

        for (int h = 0; h < 7; h++) {
            views.setTextColor(HEADER_IDS[h], (h == 6) ? COLOR_SUNDAY : mutedTextColor);
        }

        // Only attach the full MainActivity launch PendingIntent to the top-right OPEN button
        Intent launchIntent = new Intent(context, MainActivity.class);
        launchIntent.putExtra("reset_widget_month", true);
        launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent openAppPendingIntent = PendingIntent.getActivity(
            context,
            101,
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.btn_widget_open_app, openAppPendingIntent);

        int[] rowHasDay = new int[6];

        for (int i = 0; i < 42; i++) {
            int dayNum = i - mondayOffset + 1;
            int row = i / 7;
            int col = i % 7;

            if (dayNum < 1 || dayNum > daysInMonth) {
                views.setTextViewText(DAY_IDS[i], "");
                views.setViewVisibility(DOT_IDS[i], View.GONE);
                views.setTextViewText(EMOJI_IDS[i], "");
                views.setViewVisibility(EMOJI_IDS[i], View.GONE);
                views.setInt(CELL_IDS[i], "setBackgroundResource", 0);
                views.setOnClickPendingIntent(CELL_IDS[i], null);
                continue;
            }

            rowHasDay[row] = 1;
            String dateId = String.format(Locale.US, "%04d-%02d-%02d", year, month + 1, dayNum);
            boolean isToday = (year == todayYear && month == todayMonth && dayNum == todayDay);
            boolean isSunday = (col == 6);
            boolean isHolidayDate = holidayDates.contains(dateId);

            views.setTextViewText(DAY_IDS[i], String.valueOf(dayNum));
            if (isSunday) {
                views.setTextColor(DAY_IDS[i], COLOR_SUNDAY);
            } else if (isToday) {
                views.setTextColor(DAY_IDS[i], accentColor);
            } else {
                views.setTextColor(DAY_IDS[i], primaryTextColor);
            }

            if (isToday) {
                views.setInt(
                    CELL_IDS[i],
                    "setBackgroundResource",
                    isLight ? R.drawable.widget_calendar_today_bg_light : R.drawable.widget_calendar_today_bg_dark
                );
            } else if (isHolidayDate) {
                views.setInt(
                    CELL_IDS[i],
                    "setBackgroundResource",
                    isLight ? R.drawable.widget_calendar_holiday_bg_light : R.drawable.widget_calendar_holiday_bg_dark
                );
            } else {
                views.setInt(
                    CELL_IDS[i],
                    "setBackgroundResource",
                    isLight ? R.drawable.widget_calendar_cell_bg_light : R.drawable.widget_calendar_cell_bg_dark
                );
            }

            // Merge attendance status across ALL job profiles (picking highest-priority status dot)
            String status = "";
            boolean isLate = false;
            boolean isLoggedHoliday = false;
            int bestPriority = -1;

            if (allRecordsObj.length() > 0) {
                Iterator<String> jobKeys = allRecordsObj.keys();
                while (jobKeys.hasNext()) {
                    String jKey = jobKeys.next();
                    JSONObject jobMap = allRecordsObj.optJSONObject(jKey);
                    if (jobMap == null) continue;
                    JSONObject jRec = jobMap.optJSONObject(dateId);
                    if (jRec == null) continue;
                    String st = jRec.optString("status", "").trim();
                    if (st.isEmpty()) continue;
                    if ("Holiday".equalsIgnoreCase(st)) {
                        isLoggedHoliday = true;
                        continue;
                    }
                    boolean late = jRec.optBoolean("isLate", false);
                    int prio = getStatusPriority(st, late);
                    if (prio > bestPriority) {
                        bestPriority = prio;
                        status = st;
                        isLate = late;
                    }
                }
            } else {
                JSONObject rec = recordsObj.optJSONObject(dateId);
                status = rec != null ? rec.optString("status", "").trim() : "";
                isLate = rec != null && rec.optBoolean("isLate", false);
                isLoggedHoliday = "Holiday".equalsIgnoreCase(status);
            }

            // Colored dots ONLY for attendance statuses (Present / Late / Half / Short / Full Leave)
            boolean hasAttendanceDot = !status.isEmpty() && !"Holiday".equalsIgnoreCase(status);
            if (hasAttendanceDot) {
                int dotColor = WorkTrackQuickWidget.getStatusColor(status, isLate, isLight);
                views.setViewVisibility(DOT_IDS[i], View.VISIBLE);
                views.setInt(DOT_IDS[i], "setColorFilter", dotColor);
            } else {
                views.setViewVisibility(DOT_IDS[i], View.GONE);
            }

            // Mini emojis side-by-side for Poya / Holiday / Birthday / Google Calendar Event
            Set<String> cellEmojis = new LinkedHashSet<>();
            if (isHolidayDate || isLoggedHoliday) {
                String hName = getHolidayNameFromPrefs(prefs, dateId);
                cellEmojis.add(getHolidayEmoji(hName));
            }
            Set<String> devSet = deviceEmojis.get(dateId);
            if (devSet != null) {
                cellEmojis.addAll(devSet);
            }

            if (!cellEmojis.isEmpty()) {
                int maxEmojis = hasAttendanceDot ? 2 : 3;
                StringBuilder emojiSb = new StringBuilder();
                int count = 0;
                for (String em : cellEmojis) {
                    emojiSb.append(em);
                    count++;
                    if (count >= maxEmojis) break;
                }
                views.setTextViewText(EMOJI_IDS[i], emojiSb.toString());
                views.setViewVisibility(EMOJI_IDS[i], View.VISIBLE);
            } else {
                views.setTextViewText(EMOJI_IDS[i], "");
                views.setViewVisibility(EMOJI_IDS[i], View.GONE);
            }

            // Tapping any date cell opens the floating translucent Home Screen QuickLogWidgetActivity
            Intent dayIntent = new Intent(context, QuickLogWidgetActivity.class);
            dayIntent.putExtra(QuickLogWidgetActivity.EXTRA_SELECTED_DATE, dateId);
            dayIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            int requestCode = 2000 + (year % 100) * 1000 + (month + 1) * 40 + dayNum;
            PendingIntent dayPendingIntent = PendingIntent.getActivity(
                context,
                requestCode,
                dayIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
            views.setOnClickPendingIntent(CELL_IDS[i], dayPendingIntent);
        }

        for (int r = 0; r < 6; r++) {
            views.setViewVisibility(ROW_IDS[r], rowHasDay[r] == 1 ? View.VISIBLE : View.GONE);
        }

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
        if (intent == null || intent.getAction() == null) return;
        String action = intent.getAction();
        if (AppWidgetManager.ACTION_APPWIDGET_UPDATE.equals(action)) {
            updateAllWidgets(context);
        } else if (ACTION_PREV_MONTH.equals(action)) {
            SharedPreferences prefs = context.getSharedPreferences(
                WorkTrackQuickWidget.PREFS_NAME,
                Context.MODE_PRIVATE
            );
            int offset = prefs.getInt(WorkTrackQuickWidget.KEY_WIDGET_MONTH_OFFSET, 0);
            prefs.edit().putInt(WorkTrackQuickWidget.KEY_WIDGET_MONTH_OFFSET, offset - 1).apply();
            updateAllWidgets(context);
        } else if (ACTION_NEXT_MONTH.equals(action)) {
            SharedPreferences prefs = context.getSharedPreferences(
                WorkTrackQuickWidget.PREFS_NAME,
                Context.MODE_PRIVATE
            );
            int offset = prefs.getInt(WorkTrackQuickWidget.KEY_WIDGET_MONTH_OFFSET, 0);
            prefs.edit().putInt(WorkTrackQuickWidget.KEY_WIDGET_MONTH_OFFSET, offset + 1).apply();
            updateAllWidgets(context);
        }
    }
}
`;

const WORKTRACK_SCHEDULE_WIDGET_SOURCE = `package com.worktrack.proattendance2026;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.Uri;
import android.widget.RemoteViews;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Locale;

public class WorkTrackScheduleWidget extends AppWidgetProvider {
    private static final int COLOR_ACCENT_DARK = Color.parseColor("#00FF88");
    private static final int COLOR_ACCENT_LIGHT = Color.parseColor("#047857");
    private static final int COLOR_TEXT_DARK = Color.parseColor("#F8FAFC");
    private static final int COLOR_TEXT_LIGHT = Color.parseColor("#0F172A");

    public static void updateAllWidgets(Context context) {
        if (context == null) return;
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        ComponentName component = new ComponentName(context, WorkTrackScheduleWidget.class);
        int[] ids = manager.getAppWidgetIds(component);
        if (ids != null && ids.length > 0) {
            for (int appWidgetId : ids) {
                updateAppWidget(context, manager, appWidgetId);
            }
            manager.notifyAppWidgetViewDataChanged(ids, R.id.schedule_list_view);
        }
    }

    static void updateAppWidget(Context context, AppWidgetManager manager, int appWidgetId) {
        SharedPreferences prefs = context.getSharedPreferences(
            WorkTrackQuickWidget.PREFS_NAME,
            Context.MODE_PRIVATE
        );
        boolean isLight = "light".equalsIgnoreCase(prefs.getString(WorkTrackQuickWidget.KEY_THEME, "dark"));

        int primaryTextColor = isLight ? COLOR_TEXT_LIGHT : COLOR_TEXT_DARK;

        String monthYear = new SimpleDateFormat("MMMM yyyy", Locale.US).format(Calendar.getInstance().getTime());

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_worktrack_schedule);
        views.setInt(
            R.id.schedule_widget_root,
            "setBackgroundResource",
            isLight ? R.drawable.widget_calendar_bg_light : R.drawable.widget_calendar_bg_dark
        );
        views.setTextViewText(R.id.schedule_month_title, monthYear);
        views.setTextColor(R.id.schedule_month_title, primaryTextColor);
        views.setTextColor(R.id.btn_schedule_add, isLight ? Color.parseColor("#045D32") : COLOR_ACCENT_DARK);
        views.setInt(
            R.id.btn_schedule_add,
            "setBackgroundResource",
            isLight ? R.drawable.widget_schedule_add_bg_light : R.drawable.widget_schedule_add_bg_dark
        );

        // Top-right '+' button opens QuickLogWidgetActivity pre-selected to today
        String todayId = WorkTrackQuickWidget.getTodayDateId();
        Intent addIntent = new Intent(context, QuickLogWidgetActivity.class);
        addIntent.putExtra(QuickLogWidgetActivity.EXTRA_SELECTED_DATE, todayId);
        addIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent addPendingIntent = PendingIntent.getActivity(
            context,
            4001,
            addIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.btn_schedule_add, addPendingIntent);

        // Header tap opens main WorkTrack app
        Intent openAppIntent = new Intent(context, MainActivity.class);
        openAppIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent openAppPendingIntent = PendingIntent.getActivity(
            context,
            4002,
            openAppIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.schedule_header_title_group, openAppPendingIntent);

        // Bind scrollable ListView to WorkTrackScheduleService
        Intent serviceIntent = new Intent(context, WorkTrackScheduleService.class);
        serviceIntent.putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId);
        serviceIntent.setData(Uri.parse(serviceIntent.toUri(Intent.URI_INTENT_SCHEME)));
        views.setRemoteAdapter(R.id.schedule_list_view, serviceIntent);
        views.setEmptyView(R.id.schedule_list_view, R.id.schedule_empty_view);

        // PendingIntent template for tapping any row (FLAG_MUTABLE required on Android 12+ so fillInIntent extras pass through)
        Intent rowTemplateIntent = new Intent(context, QuickLogWidgetActivity.class);
        rowTemplateIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent rowTemplatePendingIntent = PendingIntent.getActivity(
            context,
            4100 + appWidgetId,
            rowTemplateIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_MUTABLE
        );
        views.setPendingIntentTemplate(R.id.schedule_list_view, rowTemplatePendingIntent);

        manager.updateAppWidget(appWidgetId, views);
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            updateAppWidget(context, appWidgetManager, appWidgetId);
        }
        appWidgetManager.notifyAppWidgetViewDataChanged(appWidgetIds, R.id.schedule_list_view);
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

const WORKTRACK_SCHEDULE_SERVICE_SOURCE = `package com.worktrack.proattendance2026;

import android.Manifest;
import android.content.ContentUris;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.graphics.Color;
import android.net.Uri;
import android.provider.CalendarContract;
import android.view.View;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;
import androidx.core.content.ContextCompat;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Date;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TimeZone;
import org.json.JSONObject;

public class WorkTrackScheduleService extends RemoteViewsService {
    @Override
    public RemoteViewsFactory onGetViewFactory(Intent intent) {
        return new ScheduleRemoteViewsFactory(this.getApplicationContext());
    }

    private static class CalendarEntry {
        final String title;
        final long beginMs;
        final long endMs;
        final boolean allDay;
        final boolean isBirthday;
        final boolean isHoliday;

        CalendarEntry(String title, long beginMs, long endMs, boolean allDay, boolean isBirthday, boolean isHoliday) {
            this.title = title;
            this.beginMs = beginMs;
            this.endMs = endMs;
            this.allDay = allDay;
            this.isBirthday = isBirthday;
            this.isHoliday = isHoliday;
        }
    }

    private static class AgendaDayItem {
        final String dateId;
        final String dayShort;
        final String dayNum;
        final boolean isToday;
        final boolean isSunday;
        final String attendanceText;
        final int attendanceBgRes;
        final int attendanceTextColor;
        final String holidayText;
        final String birthdayText;
        final String eventText;

        AgendaDayItem(
            String dateId,
            String dayShort,
            String dayNum,
            boolean isToday,
            boolean isSunday,
            String attendanceText,
            int attendanceBgRes,
            int attendanceTextColor,
            String holidayText,
            String birthdayText,
            String eventText
        ) {
            this.dateId = dateId;
            this.dayShort = dayShort;
            this.dayNum = dayNum;
            this.isToday = isToday;
            this.isSunday = isSunday;
            this.attendanceText = attendanceText;
            this.attendanceBgRes = attendanceBgRes;
            this.attendanceTextColor = attendanceTextColor;
            this.holidayText = holidayText;
            this.birthdayText = birthdayText;
            this.eventText = eventText;
        }
    }

    private static class ScheduleRemoteViewsFactory implements RemoteViewsFactory {
        private final Context context;
        private final List<AgendaDayItem> items = new ArrayList<>();
        private boolean isLight = false;

        ScheduleRemoteViewsFactory(Context context) {
            this.context = context;
        }

        @Override
        public void onCreate() {
            loadData();
        }

        @Override
        public void onDataSetChanged() {
            loadData();
        }

        @Override
        public void onDestroy() {
            items.clear();
        }

        @Override
        public int getCount() {
            return items.size();
        }

        private String formatTime24To12(String hhmm) {
            if (hhmm == null || hhmm.trim().isEmpty()) return "";
            try {
                String[] parts = hhmm.trim().split(":");
                if (parts.length < 2) return hhmm.trim();
                int h = Integer.parseInt(parts[0]);
                int m = Integer.parseInt(parts[1]);
                String period = h >= 12 ? "PM" : "AM";
                int h12 = h % 12;
                if (h12 == 0) h12 = 12;
                return String.format(Locale.US, "%d:%02d %s", h12, m, period);
            } catch (Exception ignored) {
                return hhmm.trim();
            }
        }

        private String formatEventRange(long beginMs, long endMs) {
            if (beginMs <= 0L) return "";
            SimpleDateFormat timeFmt = new SimpleDateFormat("h:mm a", Locale.US);
            SimpleDateFormat shortFmt = new SimpleDateFormat("h:mm", Locale.US);
            SimpleDateFormat ampmFmt = new SimpleDateFormat("a", Locale.US);
            Date startDate = new Date(beginMs);
            if (endMs <= beginMs) {
                return timeFmt.format(startDate);
            }
            Date endDate = new Date(endMs);
            String startPeriod = ampmFmt.format(startDate);
            String endPeriod = ampmFmt.format(endDate);
            if (startPeriod.equalsIgnoreCase(endPeriod)) {
                return shortFmt.format(startDate) + " \u2013 " + timeFmt.format(endDate);
            }
            return timeFmt.format(startDate) + " \u2013 " + timeFmt.format(endDate);
        }

        private Map<String, List<CalendarEntry>> loadCalendarEntries(long rangeStartMs, long rangeEndMs) {
            Map<String, List<CalendarEntry>> byDate = new HashMap<>();
            if (ContextCompat.checkSelfPermission(context, Manifest.permission.READ_CALENDAR)
                    != PackageManager.PERMISSION_GRANTED) {
                return byDate;
            }

            Cursor cursor = null;
            try {
                Uri.Builder builder = CalendarContract.Instances.CONTENT_URI.buildUpon();
                ContentUris.appendId(builder, rangeStartMs - 86400000L);
                ContentUris.appendId(builder, rangeEndMs + 86400000L);

                String[] projection = new String[] {
                    CalendarContract.Instances.TITLE,
                    CalendarContract.Instances.BEGIN,
                    CalendarContract.Instances.END,
                    CalendarContract.Instances.ALL_DAY,
                    CalendarContract.Instances.CALENDAR_DISPLAY_NAME,
                    CalendarContract.Calendars.ACCOUNT_TYPE,
                    CalendarContract.Instances.OWNER_ACCOUNT
                };

                cursor = context.getContentResolver().query(
                    builder.build(),
                    projection,
                    CalendarContract.Instances.VISIBLE + " = 1",
                    null,
                    CalendarContract.Instances.BEGIN + " ASC"
                );
                if (cursor == null) return byDate;

                int idxTitle = cursor.getColumnIndex(CalendarContract.Instances.TITLE);
                int idxBegin = cursor.getColumnIndex(CalendarContract.Instances.BEGIN);
                int idxEnd = cursor.getColumnIndex(CalendarContract.Instances.END);
                int idxAllDay = cursor.getColumnIndex(CalendarContract.Instances.ALL_DAY);
                int idxCalName = cursor.getColumnIndex(CalendarContract.Instances.CALENDAR_DISPLAY_NAME);
                int idxAcctType = cursor.getColumnIndex(CalendarContract.Calendars.ACCOUNT_TYPE);
                int idxOwner = cursor.getColumnIndex(CalendarContract.Instances.OWNER_ACCOUNT);

                SimpleDateFormat localFmt = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
                SimpleDateFormat utcFmt = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
                TimeZone utcTz = TimeZone.getTimeZone("UTC");
                utcFmt.setTimeZone(utcTz);

                while (cursor.moveToNext()) {
                    String rawTitle = idxTitle >= 0 ? cursor.getString(idxTitle) : "";
                    String title = rawTitle == null ? "" : rawTitle.trim();
                    if (title.isEmpty()) continue;

                    long beginMs = idxBegin >= 0 ? cursor.getLong(idxBegin) : 0L;
                    long endMs = idxEnd >= 0 ? cursor.getLong(idxEnd) : beginMs;
                    boolean allDay = idxAllDay >= 0 && cursor.getInt(idxAllDay) == 1;
                    String rawCal = idxCalName >= 0 ? cursor.getString(idxCalName) : "";
                    String rawAcct = idxAcctType >= 0 ? cursor.getString(idxAcctType) : "";
                    String rawOwner = idxOwner >= 0 ? cursor.getString(idxOwner) : "";

                    String lowerTitle = title.toLowerCase(Locale.US);
                    String lowerCal = rawCal == null ? "" : rawCal.toLowerCase(Locale.US);
                    String lowerAcct = rawAcct == null ? "" : rawAcct.toLowerCase(Locale.US);
                    String lowerOwner = rawOwner == null ? "" : rawOwner.toLowerCase(Locale.US);

                    boolean isBirthday =
                        lowerCal.contains("birthday")
                        || lowerCal.contains("contacts")
                        || lowerAcct.contains("contacts")
                        || lowerOwner.contains("contacts")
                        || lowerTitle.contains("birthday")
                        || lowerTitle.contains("b'day")
                        || lowerTitle.contains("bday");

                    boolean isHoliday =
                        !isBirthday && (
                            lowerCal.contains("holiday")
                            || lowerCal.contains("poya")
                            || lowerCal.contains("public holiday")
                            || lowerTitle.contains("holiday")
                            || lowerTitle.contains("poya")
                            || lowerTitle.contains("independence day")
                            || lowerTitle.contains("christmas")
                            || lowerTitle.contains("good friday")
                            || lowerTitle.contains("new year")
                            || lowerTitle.contains("deepavali")
                            || lowerTitle.contains("diwali")
                            || lowerTitle.contains("thai pongal")
                            || lowerTitle.contains("vesak")
                            || lowerTitle.contains("ramazan")
                            || lowerTitle.contains("id-ul")
                            || lowerTitle.contains("milad")
                        );

                    CalendarEntry entry = new CalendarEntry(title, beginMs, endMs, allDay, isBirthday, isHoliday);
                    long effectiveEndMs = (endMs > beginMs) ? (endMs - 1L) : beginMs;

                    if (allDay) {
                        Calendar stepCal = Calendar.getInstance(utcTz);
                        stepCal.setTimeInMillis(beginMs);
                        stepCal.set(Calendar.HOUR_OF_DAY, 0);
                        stepCal.set(Calendar.MINUTE, 0);
                        stepCal.set(Calendar.SECOND, 0);
                        stepCal.set(Calendar.MILLISECOND, 0);

                        Calendar endCal = Calendar.getInstance(utcTz);
                        endCal.setTimeInMillis(effectiveEndMs);
                        endCal.set(Calendar.HOUR_OF_DAY, 0);
                        endCal.set(Calendar.MINUTE, 0);
                        endCal.set(Calendar.SECOND, 0);
                        endCal.set(Calendar.MILLISECOND, 0);

                        int guard = 0;
                        while (stepCal.getTimeInMillis() <= endCal.getTimeInMillis() && guard < 35) {
                            String dStr = utcFmt.format(stepCal.getTime());
                            List<CalendarEntry> list = byDate.get(dStr);
                            if (list == null) {
                                list = new ArrayList<>();
                                byDate.put(dStr, list);
                            }
                            list.add(entry);
                            stepCal.add(Calendar.DAY_OF_MONTH, 1);
                            guard++;
                        }
                    } else {
                        Calendar stepCal = Calendar.getInstance();
                        stepCal.setTimeInMillis(beginMs);
                        stepCal.set(Calendar.HOUR_OF_DAY, 0);
                        stepCal.set(Calendar.MINUTE, 0);
                        stepCal.set(Calendar.SECOND, 0);
                        stepCal.set(Calendar.MILLISECOND, 0);

                        Calendar endCal = Calendar.getInstance();
                        endCal.setTimeInMillis(effectiveEndMs);
                        endCal.set(Calendar.HOUR_OF_DAY, 0);
                        endCal.set(Calendar.MINUTE, 0);
                        endCal.set(Calendar.SECOND, 0);
                        endCal.set(Calendar.MILLISECOND, 0);

                        int guard = 0;
                        while (stepCal.getTimeInMillis() <= endCal.getTimeInMillis() && guard < 35) {
                            String dStr = localFmt.format(stepCal.getTime());
                            List<CalendarEntry> list = byDate.get(dStr);
                            if (list == null) {
                                list = new ArrayList<>();
                                byDate.put(dStr, list);
                            }
                            list.add(entry);
                            stepCal.add(Calendar.DAY_OF_MONTH, 1);
                            guard++;
                        }
                    }
                }
            } catch (Exception ignored) {
                // Keep widget resilient if CalendarContract is unavailable
            } finally {
                if (cursor != null) {
                    try {
                        cursor.close();
                    } catch (Exception ignored) {}
                }
            }
            return byDate;
        }

        private String joinLimited(List<String> lines) {
            if (lines.isEmpty()) return "";
            StringBuilder sb = new StringBuilder();
            int limit = Math.min(lines.size(), 2);
            for (int i = 0; i < limit; i++) {
                if (i > 0) sb.append("\\n");
                sb.append(lines.get(i));
            }
            if (lines.size() > 2) {
                sb.append(" (+").append(lines.size() - 2).append(" more)");
            }
            return sb.toString();
        }

        private void loadData() {
            items.clear();
            SharedPreferences prefs = context.getSharedPreferences(
                WorkTrackQuickWidget.PREFS_NAME,
                Context.MODE_PRIVATE
            );
            isLight = "light".equalsIgnoreCase(prefs.getString(WorkTrackQuickWidget.KEY_THEME, "dark"));

            JSONObject recordsObj;
            try {
                recordsObj = new JSONObject(prefs.getString(WorkTrackQuickWidget.KEY_RECORDS_MAP, "{}"));
            } catch (Exception ignored) {
                recordsObj = new JSONObject();
            }

            JSONObject allRecordsObj;
            try {
                allRecordsObj = new JSONObject(prefs.getString(WorkTrackQuickWidget.KEY_ALL_RECORDS_MAP, "{}"));
            } catch (Exception ignored) {
                allRecordsObj = new JSONObject();
            }

            Map<String, String> jobNamesById = new HashMap<>();
            List<String> orderedJobIds = new ArrayList<>();
            try {
                org.json.JSONArray jobsArr = new org.json.JSONArray(prefs.getString(WorkTrackQuickWidget.KEY_JOBS_LIST, "[]"));
                for (int j = 0; j < jobsArr.length(); j++) {
                    JSONObject jObj = jobsArr.optJSONObject(j);
                    if (jObj == null) continue;
                    String jId = jObj.optString("id", "").trim();
                    String jName = jObj.optString("name", "").trim();
                    if (!jId.isEmpty()) {
                        jobNamesById.put(jId, jName.isEmpty() ? "WorkTrack" : jName);
                        orderedJobIds.add(jId);
                    }
                }
            } catch (Exception ignored) {}

            java.util.Iterator<String> extraJobKeys = allRecordsObj.keys();
            while (extraJobKeys.hasNext()) {
                String k = extraJobKeys.next();
                if (!orderedJobIds.contains(k)) {
                    orderedJobIds.add(k);
                }
            }
            String fallbackCompany = prefs.getString(WorkTrackQuickWidget.KEY_COMPANY, "WorkTrack");
            if (fallbackCompany == null || fallbackCompany.trim().isEmpty()) {
                fallbackCompany = "WorkTrack";
            } else {
                fallbackCompany = fallbackCompany.trim();
            }

            Set<String> holidayDates = WorkTrackCalendarWidget.getHolidayDateSet(prefs);

            Calendar startCal = Calendar.getInstance();
            startCal.set(Calendar.HOUR_OF_DAY, 0);
            startCal.set(Calendar.MINUTE, 0);
            startCal.set(Calendar.SECOND, 0);
            startCal.set(Calendar.MILLISECOND, 0);
            long rangeStartMs = startCal.getTimeInMillis();

            Calendar endCal = (Calendar) startCal.clone();
            endCal.add(Calendar.DAY_OF_MONTH, 30);
            endCal.set(Calendar.HOUR_OF_DAY, 23);
            endCal.set(Calendar.MINUTE, 59);
            endCal.set(Calendar.SECOND, 59);
            endCal.set(Calendar.MILLISECOND, 999);
            long rangeEndMs = endCal.getTimeInMillis();

            Map<String, List<CalendarEntry>> deviceByDate = loadCalendarEntries(rangeStartMs, rangeEndMs);

            SimpleDateFormat idFmt = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
            SimpleDateFormat dayShortFmt = new SimpleDateFormat("EEE", Locale.US);
            Calendar iter = (Calendar) startCal.clone();

            for (int offset = 0; offset <= 30; offset++) {
                String dateId = idFmt.format(iter.getTime());
                boolean isToday = (offset == 0);
                boolean isSunday = (iter.get(Calendar.DAY_OF_WEEK) == Calendar.SUNDAY);
                String dayShort = dayShortFmt.format(iter.getTime());
                String dayNum = String.valueOf(iter.get(Calendar.DAY_OF_MONTH));

                List<String> attendanceLines = new ArrayList<>();
                boolean isLoggedHoliday = false;
                int attendanceBgRes = isLight ? R.drawable.widget_schedule_pill_muted_light : R.drawable.widget_schedule_pill_muted_dark;
                int attendanceTextColor = isLight ? Color.parseColor("#334155") : Color.parseColor("#CBD5E1");
                boolean pickedPillStyle = false;

                if (allRecordsObj.length() > 0) {
                    for (String jId : orderedJobIds) {
                        JSONObject jobMap = allRecordsObj.optJSONObject(jId);
                        if (jobMap == null) continue;
                        JSONObject rec = jobMap.optJSONObject(dateId);
                        if (rec == null) continue;
                        String status = rec.optString("status", "").trim();
                        if (status.isEmpty()) continue;
                        if ("Holiday".equalsIgnoreCase(status)) {
                            isLoggedHoliday = true;
                            continue;
                        }
                        boolean isLate = rec.optBoolean("isLate", false);
                        String inTime = formatTime24To12(rec.optString("inTime", ""));
                        String outTime = formatTime24To12(rec.optString("outTime", ""));
                        String jName = jobNamesById.containsKey(jId) ? jobNamesById.get(jId) : fallbackCompany;

                        StringBuilder sb = new StringBuilder();
                        String sLower = status.toLowerCase(Locale.US);
                        if ("Present".equalsIgnoreCase(status)) {
                            if (isLate) {
                                sb.append("\uD83D\uDD35 ").append(jName).append(" \u2022 Late");
                                if (!pickedPillStyle) {
                                    attendanceBgRes = isLight ? R.drawable.widget_schedule_pill_cyan_light : R.drawable.widget_schedule_pill_cyan_dark;
                                    attendanceTextColor = isLight ? Color.parseColor("#0369A1") : Color.parseColor("#67E8F9");
                                    pickedPillStyle = true;
                                }
                            } else {
                                sb.append("\uD83D\uDFE2 ").append(jName).append(" \u2022 Present");
                                if (!pickedPillStyle) {
                                    attendanceBgRes = isLight ? R.drawable.widget_schedule_pill_green_light : R.drawable.widget_schedule_pill_green_dark;
                                    attendanceTextColor = isLight ? Color.parseColor("#045D32") : Color.parseColor("#00FF88");
                                    pickedPillStyle = true;
                                }
                            }
                        } else if (sLower.contains("half")) {
                            sb.append("\uD83D\uDFE1 ").append(jName).append(" \u2022 Half Day");
                            if (!pickedPillStyle) {
                                attendanceBgRes = isLight ? R.drawable.widget_schedule_pill_amber_light : R.drawable.widget_schedule_pill_amber_dark;
                                attendanceTextColor = isLight ? Color.parseColor("#92400E") : Color.parseColor("#FCD34D");
                                pickedPillStyle = true;
                            }
                        } else if (sLower.contains("short")) {
                            sb.append("\uD83D\uDFE1 ").append(jName).append(" \u2022 Short Leave");
                            if (!pickedPillStyle) {
                                attendanceBgRes = isLight ? R.drawable.widget_schedule_pill_amber_light : R.drawable.widget_schedule_pill_amber_dark;
                                attendanceTextColor = isLight ? Color.parseColor("#92400E") : Color.parseColor("#FCD34D");
                                pickedPillStyle = true;
                            }
                        } else if (sLower.contains("leave")) {
                            sb.append("\uD83D\uDD34 ").append(jName).append(" \u2022 Full Day Leave");
                            if (!pickedPillStyle) {
                                attendanceBgRes = isLight ? R.drawable.widget_schedule_pill_red_light : R.drawable.widget_schedule_pill_red_dark;
                                attendanceTextColor = isLight ? Color.parseColor("#B91C1C") : Color.parseColor("#FCA5A5");
                                pickedPillStyle = true;
                            }
                        } else {
                            sb.append(jName).append(" \u2022 ").append(status);
                            pickedPillStyle = true;
                        }
                        if (!inTime.isEmpty()) {
                            sb.append(" \u2022 In: ").append(inTime);
                        }
                        if (!outTime.isEmpty()) {
                            sb.append(" \u2022 Out: ").append(outTime);
                        }
                        attendanceLines.add(sb.toString());
                    }
                } else {
                    JSONObject rec = recordsObj.optJSONObject(dateId);
                    String status = rec != null ? rec.optString("status", "").trim() : "";
                    boolean isLate = rec != null && rec.optBoolean("isLate", false);
                    String inTime = rec != null ? formatTime24To12(rec.optString("inTime", "")) : "";
                    String outTime = rec != null ? formatTime24To12(rec.optString("outTime", "")) : "";
                    isLoggedHoliday = "Holiday".equalsIgnoreCase(status);
                    if (!status.isEmpty() && !isLoggedHoliday) {
                        StringBuilder sb = new StringBuilder();
                        String sLower = status.toLowerCase(Locale.US);
                        if ("Present".equalsIgnoreCase(status)) {
                            if (isLate) {
                                sb.append("\uD83D\uDD35 ").append(fallbackCompany).append(" \u2022 Late");
                                attendanceBgRes = isLight ? R.drawable.widget_schedule_pill_cyan_light : R.drawable.widget_schedule_pill_cyan_dark;
                                attendanceTextColor = isLight ? Color.parseColor("#0369A1") : Color.parseColor("#67E8F9");
                            } else {
                                sb.append("\uD83D\uDFE2 ").append(fallbackCompany).append(" \u2022 Present");
                                attendanceBgRes = isLight ? R.drawable.widget_schedule_pill_green_light : R.drawable.widget_schedule_pill_green_dark;
                                attendanceTextColor = isLight ? Color.parseColor("#045D32") : Color.parseColor("#00FF88");
                            }
                        } else if (sLower.contains("half")) {
                            sb.append("\uD83D\uDFE1 ").append(fallbackCompany).append(" \u2022 Half Day");
                            attendanceBgRes = isLight ? R.drawable.widget_schedule_pill_amber_light : R.drawable.widget_schedule_pill_amber_dark;
                            attendanceTextColor = isLight ? Color.parseColor("#92400E") : Color.parseColor("#FCD34D");
                        } else if (sLower.contains("short")) {
                            sb.append("\uD83D\uDFE1 ").append(fallbackCompany).append(" \u2022 Short Leave");
                            attendanceBgRes = isLight ? R.drawable.widget_schedule_pill_amber_light : R.drawable.widget_schedule_pill_amber_dark;
                            attendanceTextColor = isLight ? Color.parseColor("#92400E") : Color.parseColor("#FCD34D");
                        } else if (sLower.contains("leave")) {
                            sb.append("\uD83D\uDD34 ").append(fallbackCompany).append(" \u2022 Full Day Leave");
                            attendanceBgRes = isLight ? R.drawable.widget_schedule_pill_red_light : R.drawable.widget_schedule_pill_red_dark;
                            attendanceTextColor = isLight ? Color.parseColor("#B91C1C") : Color.parseColor("#FCA5A5");
                        } else {
                            sb.append(fallbackCompany).append(" \u2022 ").append(status);
                        }
                        if (!inTime.isEmpty()) {
                            sb.append(" \u2022 In: ").append(inTime);
                        }
                        if (!outTime.isEmpty()) {
                            sb.append(" \u2022 Out: ").append(outTime);
                        }
                        attendanceLines.add(sb.toString());
                    }
                }

                String attendanceText;
                if (!attendanceLines.isEmpty()) {
                    StringBuilder joinSb = new StringBuilder();
                    int limit = Math.min(attendanceLines.size(), 3);
                    for (int a = 0; a < limit; a++) {
                        if (a > 0) joinSb.append("\\n");
                        joinSb.append(attendanceLines.get(a));
                    }
                    attendanceText = joinSb.toString();
                } else if (isToday) {
                    attendanceText = "No attendance logged";
                } else {
                    attendanceText = "";
                }

                Set<String> holidaySet = new LinkedHashSet<>();
                Set<String> seenHolidayLower = new LinkedHashSet<>();
                if (holidayDates.contains(dateId) || isLoggedHoliday) {
                    String hName = WorkTrackCalendarWidget.getHolidayName(context, dateId);
                    if (hName == null || hName.trim().isEmpty()) {
                        hName = "Holiday";
                    }
                    String em = WorkTrackCalendarWidget.getHolidayEmoji(hName);
                    holidaySet.add(em + " " + hName.trim());
                    seenHolidayLower.add(hName.trim().toLowerCase(Locale.US));
                }

                List<String> birthdayLines = new ArrayList<>();
                Set<String> seenBdayLower = new LinkedHashSet<>();
                List<String> eventLines = new ArrayList<>();
                Set<String> seenEventLower = new LinkedHashSet<>();

                List<CalendarEntry> dayEntries = deviceByDate.get(dateId);
                if (dayEntries != null) {
                    for (CalendarEntry ce : dayEntries) {
                        String keyLower = ce.title.toLowerCase(Locale.US);
                        if (ce.isBirthday) {
                            if (seenBdayLower.add(keyLower)) {
                                birthdayLines.add("\uD83C\uDF82 " + ce.title);
                            }
                        } else if (ce.isHoliday) {
                            if (seenHolidayLower.add(keyLower)) {
                                String em = WorkTrackCalendarWidget.getHolidayEmoji(ce.title);
                                holidaySet.add(em + " " + ce.title);
                            }
                        } else {
                            if (seenEventLower.add(keyLower)) {
                                String label = "\uD83D\uDCC5 " + ce.title;
                                if (!ce.allDay && ce.beginMs > 0L) {
                                    String range = formatEventRange(ce.beginMs, ce.endMs);
                                    if (!range.isEmpty()) {
                                        label += " \u2022 " + range;
                                    }
                                }
                                eventLines.add(label);
                            }
                        }
                    }
                }

                String holidayText = joinLimited(new ArrayList<>(holidaySet));
                String birthdayText = joinLimited(birthdayLines);
                String eventText = joinLimited(eventLines);

                boolean hasAnything = isToday
                    || !attendanceText.isEmpty()
                    || !holidayText.isEmpty()
                    || !birthdayText.isEmpty()
                    || !eventText.isEmpty();

                if (hasAnything) {
                    items.add(new AgendaDayItem(
                        dateId,
                        dayShort,
                        dayNum,
                        isToday,
                        isSunday,
                        attendanceText,
                        attendanceBgRes,
                        attendanceTextColor,
                        holidayText,
                        birthdayText,
                        eventText
                    ));
                }

                iter.add(Calendar.DAY_OF_MONTH, 1);
            }
        }

        @Override
        public RemoteViews getViewAt(int position) {
            if (position < 0 || position >= items.size()) {
                return null;
            }
            AgendaDayItem item = items.get(position);
            RemoteViews rv = new RemoteViews(context.getPackageName(), R.layout.widget_schedule_item);

            int dayColor;
            if (item.isSunday) {
                dayColor = Color.parseColor("#EF4444");
            } else if (item.isToday) {
                dayColor = isLight ? Color.parseColor("#047857") : Color.parseColor("#00FF88");
            } else {
                dayColor = isLight ? Color.parseColor("#334155") : Color.parseColor("#94A3B8");
            }
            rv.setTextViewText(R.id.schedule_item_day_name, item.dayShort);
            rv.setTextColor(R.id.schedule_item_day_name, dayColor);

            rv.setTextViewText(R.id.schedule_item_day_num, item.dayNum);
            if (item.isToday) {
                rv.setInt(
                    R.id.schedule_item_day_num,
                    "setBackgroundResource",
                    R.drawable.widget_schedule_today_badge
                );
                rv.setTextColor(R.id.schedule_item_day_num, Color.parseColor("#052E16"));
            } else {
                rv.setInt(R.id.schedule_item_day_num, "setBackgroundResource", 0);
                rv.setTextColor(
                    R.id.schedule_item_day_num,
                    item.isSunday
                        ? Color.parseColor("#EF4444")
                        : (isLight ? Color.parseColor("#0F172A") : Color.parseColor("#F8FAFC"))
                );
            }

            if (!item.attendanceText.isEmpty()) {
                rv.setViewVisibility(R.id.schedule_item_attendance, View.VISIBLE);
                rv.setTextViewText(R.id.schedule_item_attendance, item.attendanceText);
                rv.setInt(R.id.schedule_item_attendance, "setBackgroundResource", item.attendanceBgRes);
                rv.setTextColor(R.id.schedule_item_attendance, item.attendanceTextColor);
            } else {
                rv.setViewVisibility(R.id.schedule_item_attendance, View.GONE);
            }

            if (!item.holidayText.isEmpty()) {
                rv.setViewVisibility(R.id.schedule_item_holiday, View.VISIBLE);
                rv.setTextViewText(R.id.schedule_item_holiday, item.holidayText);
                rv.setInt(
                    R.id.schedule_item_holiday,
                    "setBackgroundResource",
                    isLight ? R.drawable.widget_schedule_pill_purple_light : R.drawable.widget_schedule_pill_purple_dark
                );
                rv.setTextColor(
                    R.id.schedule_item_holiday,
                    isLight ? Color.parseColor("#6B21A8") : Color.parseColor("#E9D5FF")
                );
            } else {
                rv.setViewVisibility(R.id.schedule_item_holiday, View.GONE);
            }

            if (!item.birthdayText.isEmpty()) {
                rv.setViewVisibility(R.id.schedule_item_birthday, View.VISIBLE);
                rv.setTextViewText(R.id.schedule_item_birthday, item.birthdayText);
                rv.setInt(
                    R.id.schedule_item_birthday,
                    "setBackgroundResource",
                    isLight ? R.drawable.widget_schedule_pill_pink_light : R.drawable.widget_schedule_pill_pink_dark
                );
                rv.setTextColor(
                    R.id.schedule_item_birthday,
                    isLight ? Color.parseColor("#9D174D") : Color.parseColor("#F9A8D4")
                );
            } else {
                rv.setViewVisibility(R.id.schedule_item_birthday, View.GONE);
            }

            if (!item.eventText.isEmpty()) {
                rv.setViewVisibility(R.id.schedule_item_event, View.VISIBLE);
                rv.setTextViewText(R.id.schedule_item_event, item.eventText);
                rv.setInt(
                    R.id.schedule_item_event,
                    "setBackgroundResource",
                    isLight ? R.drawable.widget_schedule_pill_cyan_light : R.drawable.widget_schedule_pill_cyan_dark
                );
                rv.setTextColor(
                    R.id.schedule_item_event,
                    isLight ? Color.parseColor("#0369A1") : Color.parseColor("#BAE6FD")
                );
            } else {
                rv.setViewVisibility(R.id.schedule_item_event, View.GONE);
            }

            rv.setInt(
                R.id.schedule_item_divider,
                "setBackgroundColor",
                isLight ? Color.parseColor("#2200C96B") : Color.parseColor("#2200FF88")
            );

            Intent fillIn = new Intent();
            fillIn.putExtra(QuickLogWidgetActivity.EXTRA_SELECTED_DATE, item.dateId);
            rv.setOnClickFillInIntent(R.id.schedule_item_root, fillIn);

            return rv;
        }

        @Override
        public RemoteViews getLoadingView() {
            return null;
        }

        @Override
        public int getViewTypeCount() {
            return 1;
        }

        @Override
        public long getItemId(int position) {
            return position;
        }

        @Override
        public boolean hasStableIds() {
            return false;
        }
    }
}
`;

const MAIN_ACTIVITY_SOURCE = `package com.worktrack.proattendance2026;

import android.Manifest;
import android.content.ContentUris;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.os.Bundle;
import android.provider.CalendarContract;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;
import org.json.JSONArray;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    private static final int REQUEST_READ_CALENDAR = 4102;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(WorkTrackWidgetPlugin.class);
        super.onCreate(savedInstanceState);

        if (this.bridge != null && this.bridge.getWebView() != null) {
            WebView webView = this.bridge.getWebView();
            webView.addJavascriptInterface(new WorkTrackBrowserBridge(), "WorkTrackBrowser");
            webView.addJavascriptInterface(new AndroidFileBridge(), "AndroidFileBridge");
        }
        handleResetWidgetMonthIntent(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleResetWidgetMonthIntent(intent);
    }

    private void handleResetWidgetMonthIntent(Intent intent) {
        if (intent == null || !intent.getBooleanExtra("reset_widget_month", false)) {
            return;
        }
        intent.removeExtra("reset_widget_month");
        SharedPreferences prefs = getSharedPreferences(
            WorkTrackQuickWidget.PREFS_NAME,
            Context.MODE_PRIVATE
        );
        prefs.edit().putInt(WorkTrackQuickWidget.KEY_WIDGET_MONTH_OFFSET, 0).apply();
        WorkTrackCalendarWidget.updateAllWidgets(this);
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQUEST_READ_CALENDAR) {
            boolean granted = grantResults != null
                && grantResults.length > 0
                && grantResults[0] == PackageManager.PERMISSION_GRANTED;
            if (granted) {
                WorkTrackQuickWidget.updateAllWidgets(this);
                WorkTrackCalendarWidget.updateAllWidgets(this);
                WorkTrackScheduleWidget.updateAllWidgets(this);
            }
            dispatchCalendarPermissionEvent(granted);
        }
    }

    private void dispatchCalendarPermissionEvent(final boolean granted) {
        final String js = "window.dispatchEvent(new CustomEvent('worktrack-calendar-permission', { detail: { granted: "
            + (granted ? "true" : "false") + " } }));";
        runOnUiThread(() -> {
            try {
                if (this.bridge != null && this.bridge.getWebView() != null) {
                    this.bridge.getWebView().evaluateJavascript(js, null);
                }
            } catch (Exception ignored) {
                // WebView may already be detached
            }
        });
    }

    private boolean isCalendarPermissionGranted() {
        return ContextCompat.checkSelfPermission(
            MainActivity.this,
            Manifest.permission.READ_CALENDAR
        ) == PackageManager.PERMISSION_GRANTED;
    }

    public class WorkTrackBrowserBridge {
        @JavascriptInterface
        public boolean openExternalUrl(final String rawUrl) {
            if (rawUrl == null || rawUrl.trim().isEmpty()) {
                return false;
            }
            final String cleanUrl = rawUrl.trim();
            if (!cleanUrl.startsWith("https://") && !cleanUrl.startsWith("http://")) {
                return false;
            }
            runOnUiThread(() -> {
                try {
                    Intent viewIntent = new Intent(Intent.ACTION_VIEW, Uri.parse(cleanUrl));
                    viewIntent.addCategory(Intent.CATEGORY_BROWSABLE);
                    viewIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(viewIntent);
                } catch (Exception ignored) {
                    // System browser unavailable
                }
            });
            return true;
        }
    }

    public class AndroidFileBridge {
        @JavascriptInterface
        public boolean hasCalendarPermission() {
            return isCalendarPermissionGranted();
        }

        @JavascriptInterface
        public void requestCalendarPermission() {
            if (isCalendarPermissionGranted()) {
                WorkTrackCalendarWidget.updateAllWidgets(MainActivity.this);
                WorkTrackScheduleWidget.updateAllWidgets(MainActivity.this);
                dispatchCalendarPermissionEvent(true);
                return;
            }
            runOnUiThread(() -> {
                try {
                    ActivityCompat.requestPermissions(
                        MainActivity.this,
                        new String[] { Manifest.permission.READ_CALENDAR },
                        REQUEST_READ_CALENDAR
                    );
                } catch (Exception ignored) {
                    dispatchCalendarPermissionEvent(false);
                }
            });
        }

        @JavascriptInterface
        public String getDeviceCalendarEvents(final long startMillis, final long endMillis) {
            JSONArray results = new JSONArray();
            if (!isCalendarPermissionGranted() || endMillis <= startMillis) {
                return results.toString();
            }

            Cursor cursor = null;
            try {
                Uri.Builder builder = CalendarContract.Instances.CONTENT_URI.buildUpon();
                ContentUris.appendId(builder, startMillis);
                ContentUris.appendId(builder, endMillis);

                String[] projection = new String[] {
                    CalendarContract.Instances.TITLE,
                    CalendarContract.Instances.BEGIN,
                    CalendarContract.Instances.END,
                    CalendarContract.Instances.ALL_DAY,
                    CalendarContract.Instances.CALENDAR_DISPLAY_NAME,
                    CalendarContract.Calendars.ACCOUNT_TYPE,
                    CalendarContract.Instances.OWNER_ACCOUNT
                };

                String selection = CalendarContract.Instances.VISIBLE + " = 1";
                String sortOrder = CalendarContract.Instances.BEGIN + " ASC";

                cursor = getContentResolver().query(
                    builder.build(),
                    projection,
                    selection,
                    null,
                    sortOrder
                );

                if (cursor != null) {
                    int idxTitle = cursor.getColumnIndex(CalendarContract.Instances.TITLE);
                    int idxBegin = cursor.getColumnIndex(CalendarContract.Instances.BEGIN);
                    int idxEnd = cursor.getColumnIndex(CalendarContract.Instances.END);
                    int idxAllDay = cursor.getColumnIndex(CalendarContract.Instances.ALL_DAY);
                    int idxCalName = cursor.getColumnIndex(CalendarContract.Instances.CALENDAR_DISPLAY_NAME);
                    int idxAcctType = cursor.getColumnIndex(CalendarContract.Calendars.ACCOUNT_TYPE);
                    int idxOwner = cursor.getColumnIndex(CalendarContract.Instances.OWNER_ACCOUNT);

                    SimpleDateFormat localFmt = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
                    SimpleDateFormat utcFmt = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
                    utcFmt.setTimeZone(TimeZone.getTimeZone("UTC"));

                    while (cursor.moveToNext()) {
                        String rawTitle = idxTitle >= 0 ? cursor.getString(idxTitle) : "";
                        String title = rawTitle == null ? "" : rawTitle.trim();
                        if (title.isEmpty()) continue;

                        long beginMs = idxBegin >= 0 ? cursor.getLong(idxBegin) : 0L;
                        long endMs = idxEnd >= 0 ? cursor.getLong(idxEnd) : beginMs;
                        boolean allDay = idxAllDay >= 0 && cursor.getInt(idxAllDay) == 1;
                        String rawCalName = idxCalName >= 0 ? cursor.getString(idxCalName) : "";
                        String calendarName = rawCalName == null ? "" : rawCalName.trim();
                        String rawAcctType = idxAcctType >= 0 ? cursor.getString(idxAcctType) : "";
                        String acctType = rawAcctType == null ? "" : rawAcctType.trim();
                        String rawOwner = idxOwner >= 0 ? cursor.getString(idxOwner) : "";
                        String ownerAccount = rawOwner == null ? "" : rawOwner.trim();

                        String titleLower = title.toLowerCase(Locale.US);
                        String calLower = calendarName.toLowerCase(Locale.US);
                        String acctLower = acctType.toLowerCase(Locale.US);
                        String ownerLower = ownerAccount.toLowerCase(Locale.US);

                        boolean isBirthday =
                            calLower.contains("birthday")
                            || calLower.contains("contacts")
                            || acctLower.contains("contacts")
                            || ownerLower.contains("contacts")
                            || titleLower.contains("birthday")
                            || titleLower.contains("b'day")
                            || titleLower.contains("bday");

                        boolean isHoliday =
                            !isBirthday && (
                                calLower.contains("holiday")
                                || calLower.contains("poya")
                                || calLower.contains("public holiday")
                                || titleLower.contains("holiday")
                                || titleLower.contains("poya")
                                || titleLower.contains("independence day")
                                || titleLower.contains("christmas")
                                || titleLower.contains("good friday")
                                || titleLower.contains("new year")
                                || titleLower.contains("deepavali")
                                || titleLower.contains("diwali")
                                || titleLower.contains("thai pongal")
                                || titleLower.contains("vesak")
                                || titleLower.contains("ramazan")
                                || titleLower.contains("id-ul")
                                || titleLower.contains("milad")
                            );

                        String dateId = allDay
                            ? utcFmt.format(new Date(beginMs))
                            : localFmt.format(new Date(beginMs));

                        JSONObject item = new JSONObject();
                        item.put("title", title);
                        item.put("dateId", dateId);
                        item.put("startMs", beginMs);
                        item.put("endMs", endMs);
                        item.put("allDay", allDay);
                        item.put("calendarName", calendarName);
                        item.put("isBirthday", isBirthday);
                        item.put("isHoliday", isHoliday);
                        results.put(item);
                    }
                }
            } catch (Exception ignored) {
                // Return partial/empty results safely if calendar provider query fails
            } finally {
                if (cursor != null) {
                    try {
                        cursor.close();
                    } catch (Exception ignored) {}
                }
            }

            return results.toString();
        }
    }
}
`;

const WIDGET_BG_DARK_XML = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <solid android:color="#D906110C" />
    <corners android:radius="14dp" />
    <stroke
        android:width="1dp"
        android:color="#00FF88" />
</shape>
`;

const WIDGET_BG_LIGHT_XML = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <solid android:color="#E6E8FBF1" />
    <corners android:radius="14dp" />
    <stroke
        android:width="1dp"
        android:color="#00C96B" />
</shape>
`;

const WIDGET_BG_XML = WIDGET_BG_DARK_XML;

const WIDGET_STATUS_DOT_XML = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="oval">
    <solid android:color="#64748B" />
    <size
        android:width="10dp"
        android:height="10dp" />
</shape>
`;

function buildClockDialXml(fillColor, ringColor, tickColor) {
  return `<?xml version="1.0" encoding="utf-8"?>
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
    <item>
        <shape android:shape="oval">
            <size
                android:width="96dp"
                android:height="96dp" />
            <solid android:color="${fillColor}" />
            <stroke
                android:width="3dp"
                android:color="${ringColor}" />
        </shape>
    </item>
    <!-- 12 o'clock tick -->
    <item
        android:bottom="78dp"
        android:left="46dp"
        android:right="46dp"
        android:top="8dp">
        <shape android:shape="rectangle">
            <corners android:radius="2dp" />
            <solid android:color="${tickColor}" />
        </shape>
    </item>
    <!-- 6 o'clock tick -->
    <item
        android:bottom="8dp"
        android:left="46dp"
        android:right="46dp"
        android:top="78dp">
        <shape android:shape="rectangle">
            <corners android:radius="2dp" />
            <solid android:color="${tickColor}" />
        </shape>
    </item>
    <!-- 9 o'clock tick -->
    <item
        android:bottom="46dp"
        android:left="8dp"
        android:right="78dp"
        android:top="46dp">
        <shape android:shape="rectangle">
            <corners android:radius="2dp" />
            <solid android:color="${tickColor}" />
        </shape>
    </item>
    <!-- 3 o'clock tick -->
    <item
        android:bottom="46dp"
        android:left="78dp"
        android:right="8dp"
        android:top="46dp">
        <shape android:shape="rectangle">
            <corners android:radius="2dp" />
            <solid android:color="${tickColor}" />
        </shape>
    </item>
    <!-- Center pin -->
    <item
        android:bottom="44dp"
        android:left="44dp"
        android:right="44dp"
        android:top="44dp">
        <shape android:shape="oval">
            <solid android:color="${ringColor}" />
        </shape>
    </item>
</layer-list>
`;
}

function buildClockHandXml(color, leftRightInset, topInset, bottomInset) {
  return `<?xml version="1.0" encoding="utf-8"?>
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
    <item>
        <shape android:shape="rectangle">
            <size
                android:width="96dp"
                android:height="96dp" />
            <solid android:color="@android:color/transparent" />
        </shape>
    </item>
    <item
        android:bottom="${bottomInset}dp"
        android:left="${leftRightInset}dp"
        android:right="${leftRightInset}dp"
        android:top="${topInset}dp">
        <shape android:shape="rectangle">
            <corners android:radius="3dp" />
            <solid android:color="${color}" />
        </shape>
    </item>
</layer-list>
`;
}

const CLOCK_WIDGET_DRAWABLES = {
  'widget_clock_dial_dark.xml': buildClockDialXml('#1A00FF88', '#00FF88', '#B300FF88'),
  'widget_clock_dial_light.xml': buildClockDialXml('#3800FF88', '#00C96B', '#047857'),
  'widget_clock_hand_hour_dark.xml': buildClockHandXml('#F8FAFC', 45, 26, 44),
  'widget_clock_hand_hour_light.xml': buildClockHandXml('#045D32', 45, 26, 44),
  'widget_clock_hand_minute_dark.xml': buildClockHandXml('#00FF88', 46, 14, 43),
  'widget_clock_hand_minute_light.xml': buildClockHandXml('#00C96B', 46, 14, 43),
};

const WIDGET_LAYOUT_XML = `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/widget_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/widget_bg_dark"
    android:gravity="center_vertical"
    android:orientation="horizontal"
    android:paddingStart="10dp"
    android:paddingTop="6dp"
    android:paddingEnd="10dp"
    android:paddingBottom="6dp">

    <FrameLayout
        android:layout_width="42dp"
        android:layout_height="42dp">

        <AnalogClock
            android:id="@+id/widget_analog_clock_dark"
            android:layout_width="match_parent"
            android:layout_height="match_parent"
            android:dial="@drawable/widget_clock_dial_dark"
            android:hand_hour="@drawable/widget_clock_hand_hour_dark"
            android:hand_minute="@drawable/widget_clock_hand_minute_dark" />

        <AnalogClock
            android:id="@+id/widget_analog_clock_light"
            android:layout_width="match_parent"
            android:layout_height="match_parent"
            android:dial="@drawable/widget_clock_dial_light"
            android:hand_hour="@drawable/widget_clock_hand_hour_light"
            android:hand_minute="@drawable/widget_clock_hand_minute_light"
            android:visibility="gone" />
    </FrameLayout>

    <LinearLayout
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_marginStart="8dp"
        android:gravity="center_vertical"
        android:orientation="vertical">

        <TextClock
            android:id="@+id/widget_time_clock"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:format12Hour="hh:mm a"
            android:format24Hour="HH:mm"
            android:includeFontPadding="false"
            android:maxLines="1"
            android:textColor="#F8FAFC"
            android:textSize="18sp"
            android:textStyle="bold" />

        <LinearLayout
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginTop="3dp"
            android:gravity="center_vertical"
            android:orientation="horizontal">

            <TextView
                android:id="@+id/widget_date_text"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:includeFontPadding="false"
                android:letterSpacing="0.03"
                android:maxLines="1"
                android:text="SAT, JAN 2"
                android:textColor="#CBD5E1"
                android:textSize="9sp"
                android:textStyle="bold" />

            <LinearLayout
                android:id="@+id/widget_status_pill"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_marginStart="5dp"
                android:background="@drawable/widget_schedule_pill_muted_dark"
                android:gravity="center_vertical"
                android:orientation="horizontal"
                android:paddingStart="5dp"
                android:paddingTop="1.5dp"
                android:paddingEnd="5dp"
                android:paddingBottom="1.5dp">

                <ImageView
                    android:id="@+id/widget_status_dot"
                    android:layout_width="5dp"
                    android:layout_height="5dp"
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
                    android:textColor="#94A3B8"
                    android:textSize="7.5sp"
                    android:textStyle="bold" />
            </LinearLayout>
        </LinearLayout>
    </LinearLayout>

    <ImageView
        android:id="@+id/widget_divider"
        android:layout_width="1dp"
        android:layout_height="match_parent"
        android:layout_marginStart="9dp"
        android:layout_marginTop="4dp"
        android:layout_marginEnd="9dp"
        android:layout_marginBottom="4dp"
        android:background="#4D00FF88"
        android:contentDescription="Section divider" />

    <LinearLayout
        android:layout_width="0dp"
        android:layout_height="wrap_content"
        android:layout_weight="1"
        android:gravity="center_vertical"
        android:orientation="vertical">

        <TextView
            android:id="@+id/widget_today_summary"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:ellipsize="end"
            android:includeFontPadding="false"
            android:singleLine="true"
            android:text="Today: No log"
            android:textColor="#F1F5F9"
            android:textSize="9.5sp"
            android:textStyle="bold" />

        <TextView
            android:id="@+id/widget_tomorrow_summary"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="4dp"
            android:ellipsize="end"
            android:includeFontPadding="false"
            android:singleLine="true"
            android:text="Tomorrow: No events"
            android:textColor="#A7F3D0"
            android:textSize="9sp" />
    </LinearLayout>
</LinearLayout>
`;

const WIDGET_INFO_XML = `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:initialLayout="@layout/widget_worktrack_quick"
    android:minWidth="180dp"
    android:minHeight="56dp"
    android:previewLayout="@layout/widget_worktrack_quick"
    android:resizeMode="horizontal|vertical"
    android:targetCellWidth="3"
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

const CALENDAR_WIDGET_BG_DARK_XML = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <solid android:color="#D906110C" />
    <corners android:radius="16dp" />
    <stroke
        android:width="1dp"
        android:color="#00FF88" />
</shape>
`;

const CALENDAR_WIDGET_BG_LIGHT_XML = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <solid android:color="#E6E8FBF1" />
    <corners android:radius="16dp" />
    <stroke
        android:width="1dp"
        android:color="#00C96B" />
</shape>
`;

const CALENDAR_WIDGET_BG_XML = CALENDAR_WIDGET_BG_DARK_XML;

const CALENDAR_WIDGET_CELL_BG_DARK_XML = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <solid android:color="#00000000" />
    <corners android:radius="6dp" />
    <stroke
        android:width="1dp"
        android:color="#2600FF88" />
</shape>
`;

const CALENDAR_WIDGET_CELL_BG_LIGHT_XML = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <solid android:color="#00000000" />
    <corners android:radius="6dp" />
    <stroke
        android:width="1dp"
        android:color="#3300C96B" />
</shape>
`;

const CALENDAR_WIDGET_TODAY_BG_DARK_XML = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <solid android:color="#2600FF88" />
    <corners android:radius="6dp" />
    <stroke
        android:width="2dp"
        android:color="#00FF88" />
</shape>
`;

const CALENDAR_WIDGET_TODAY_BG_LIGHT_XML = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <solid android:color="#2E00FF88" />
    <corners android:radius="6dp" />
    <stroke
        android:width="2dp"
        android:color="#00C96B" />
</shape>
`;

const CALENDAR_WIDGET_TODAY_BG_XML = CALENDAR_WIDGET_TODAY_BG_DARK_XML;

const CALENDAR_WIDGET_HOLIDAY_BG_DARK_XML = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <solid android:color="#1FA855F7" />
    <corners android:radius="6dp" />
    <stroke
        android:width="1dp"
        android:color="#66A855F7" />
</shape>
`;

const CALENDAR_WIDGET_HOLIDAY_BG_LIGHT_XML = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <solid android:color="#24A855F7" />
    <corners android:radius="6dp" />
    <stroke
        android:width="1dp"
        android:color="#809333EA" />
</shape>
`;

const CALENDAR_WIDGET_HOLIDAY_BG_XML = CALENDAR_WIDGET_HOLIDAY_BG_DARK_XML;

const CALENDAR_WIDGET_DOT_XML = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="oval">
    <solid android:color="#64748B" />
    <size
        android:width="4dp"
        android:height="4dp" />
</shape>
`;

const CALENDAR_WIDGET_INFO_XML = `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:initialLayout="@layout/widget_worktrack_calendar"
    android:minWidth="250dp"
    android:minHeight="110dp"
    android:previewLayout="@layout/widget_worktrack_calendar"
    android:resizeMode="horizontal|vertical"
    android:targetCellWidth="4"
    android:targetCellHeight="2"
    android:updatePeriodMillis="1800000"
    android:widgetCategory="home_screen" />
`;

function buildCalendarWidgetLayoutXml() {
  const days = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
  const headerCells = days
    .map(
      (d, idx) => `        <TextView
            android:id="@+id/cal_hdr_${idx}"
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:gravity="center"
            android:includeFontPadding="false"
            android:text="${d}"
            android:textColor="${d === 'SUN' ? '#EF4444' : '#94A3B8'}"
            android:textSize="7.5sp"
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
            android:clickable="true"
            android:focusable="true"
            android:gravity="center"
            android:orientation="vertical"
            android:paddingTop="0.5dp"
            android:paddingBottom="0.5dp">

            <TextView
                android:id="@+id/cal_day_${idx}"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:includeFontPadding="false"
                android:text=""
                android:textColor="${c === 6 ? '#EF4444' : '#F8FAFC'}"
                android:textSize="12sp"
                android:textStyle="bold" />

            <LinearLayout
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_marginTop="0.5dp"
                android:gravity="center"
                android:orientation="horizontal">

                <ImageView
                    android:id="@+id/cal_dot_${idx}"
                    android:layout_width="4dp"
                    android:layout_height="4dp"
                    android:contentDescription="Day status indicator"
                    android:src="@drawable/widget_calendar_dot"
                    android:visibility="gone" />

                <TextView
                    android:id="@+id/cal_emoji_${idx}"
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:layout_marginStart="1dp"
                    android:includeFontPadding="false"
                    android:maxLines="1"
                    android:text=""
                    android:textSize="9sp"
                    android:visibility="gone" />
            </LinearLayout>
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
    android:background="@drawable/widget_calendar_bg_dark"
    android:orientation="vertical"
    android:paddingLeft="6dp"
    android:paddingRight="6dp"
    android:paddingTop="3dp"
    android:paddingBottom="3dp">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginBottom="1dp"
        android:gravity="center_vertical"
        android:orientation="horizontal">

        <TextView
            android:id="@+id/btn_prev_month"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:clickable="true"
            android:focusable="true"
            android:gravity="center"
            android:includeFontPadding="false"
            android:paddingStart="4dp"
            android:paddingTop="2dp"
            android:paddingEnd="4dp"
            android:paddingBottom="2dp"
            android:text="\u2039"
            android:textColor="#00FF88"
            android:textSize="14sp"
            android:textStyle="bold" />

        <TextView
            android:id="@+id/cal_month_title"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:includeFontPadding="false"
            android:maxLines="1"
            android:text="JAN 2027"
            android:textColor="#F8FAFC"
            android:textSize="10.5sp"
            android:textStyle="bold" />

        <TextView
            android:id="@+id/btn_next_month"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:clickable="true"
            android:focusable="true"
            android:gravity="center"
            android:includeFontPadding="false"
            android:paddingStart="4dp"
            android:paddingTop="2dp"
            android:paddingEnd="4dp"
            android:paddingBottom="2dp"
            android:text="\u203A"
            android:textColor="#00FF88"
            android:textSize="14sp"
            android:textStyle="bold" />

        <TextView
            android:layout_width="0dp"
            android:layout_height="1dp"
            android:layout_weight="1"
            android:text="" />

        <TextView
            android:id="@+id/btn_widget_open_app"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:clickable="true"
            android:focusable="true"
            android:includeFontPadding="false"
            android:paddingStart="6dp"
            android:paddingTop="2dp"
            android:paddingEnd="2dp"
            android:paddingBottom="2dp"
            android:text="OPEN"
            android:textColor="#00FF88"
            android:textSize="9sp"
            android:textStyle="bold" />
    </LinearLayout>

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginBottom="1dp"
        android:orientation="horizontal">
${headerCells}
    </LinearLayout>

${rowsXml.join('\n')}
</LinearLayout>
`;
}

function buildSchedulePillXml(fillColor, strokeColor) {
  return `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <solid android:color="${fillColor}" />
    <corners android:radius="8dp" />
    <stroke
        android:width="1dp"
        android:color="${strokeColor}" />
</shape>
`;
}

const SCHEDULE_WIDGET_TODAY_BADGE_XML = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="oval">
    <solid android:color="#00FF88" />
    <stroke
        android:width="1.5dp"
        android:color="#A7F3D0" />
</shape>
`;

const SCHEDULE_WIDGET_ADD_BG_DARK_XML = buildSchedulePillXml('#2600FF88', '#00FF88');
const SCHEDULE_WIDGET_ADD_BG_LIGHT_XML = buildSchedulePillXml('#3300FF88', '#00C96B');

const SCHEDULE_WIDGET_PILL_DRAWABLES = {
  'widget_schedule_pill_green_dark.xml': buildSchedulePillXml('#2200FF88', '#6600FF88'),
  'widget_schedule_pill_green_light.xml': buildSchedulePillXml('#2600C96B', '#8000C96B'),
  'widget_schedule_pill_cyan_dark.xml': buildSchedulePillXml('#2406B6D4', '#6606B6D4'),
  'widget_schedule_pill_cyan_light.xml': buildSchedulePillXml('#240284C7', '#660284C7'),
  'widget_schedule_pill_amber_dark.xml': buildSchedulePillXml('#24FFAA00', '#66FFAA00'),
  'widget_schedule_pill_amber_light.xml': buildSchedulePillXml('#24D97706', '#66D97706'),
  'widget_schedule_pill_red_dark.xml': buildSchedulePillXml('#24FF4444', '#66FF4444'),
  'widget_schedule_pill_red_light.xml': buildSchedulePillXml('#20DC2626', '#66DC2626'),
  'widget_schedule_pill_purple_dark.xml': buildSchedulePillXml('#26A855F7', '#80A855F7'),
  'widget_schedule_pill_purple_light.xml': buildSchedulePillXml('#209333EA', '#669333EA'),
  'widget_schedule_pill_pink_dark.xml': buildSchedulePillXml('#24EC4899', '#66EC4899'),
  'widget_schedule_pill_pink_light.xml': buildSchedulePillXml('#20DB2777', '#66DB2777'),
  'widget_schedule_pill_muted_dark.xml': buildSchedulePillXml('#1AFFFFFF', '#33FFFFFF'),
  'widget_schedule_pill_muted_light.xml': buildSchedulePillXml('#140F172A', '#260F172A'),
};

const SCHEDULE_WIDGET_INFO_XML = `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:initialLayout="@layout/widget_worktrack_schedule"
    android:minWidth="250dp"
    android:minHeight="140dp"
    android:previewLayout="@layout/widget_worktrack_schedule"
    android:resizeMode="horizontal|vertical"
    android:targetCellWidth="4"
    android:targetCellHeight="3"
    android:updatePeriodMillis="1800000"
    android:widgetCategory="home_screen" />
`;

const SCHEDULE_WIDGET_LAYOUT_XML = `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/schedule_widget_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/widget_calendar_bg_dark"
    android:orientation="vertical"
    android:paddingLeft="10dp"
    android:paddingRight="10dp"
    android:paddingTop="8dp"
    android:paddingBottom="8dp">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginBottom="6dp"
        android:gravity="center_vertical"
        android:orientation="horizontal">

        <LinearLayout
            android:id="@+id/schedule_header_title_group"
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:clickable="true"
            android:focusable="true"
            android:orientation="vertical">

            <TextView
                android:id="@+id/schedule_month_title"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:includeFontPadding="false"
                android:maxLines="1"
                android:text="January 2027"
                android:textColor="#F8FAFC"
                android:textSize="13.5sp"
                android:textStyle="bold" />
        </LinearLayout>

        <TextView
            android:id="@+id/btn_schedule_add"
            android:layout_width="28dp"
            android:layout_height="28dp"
            android:background="@drawable/widget_schedule_add_bg_dark"
            android:clickable="true"
            android:focusable="true"
            android:gravity="center"
            android:includeFontPadding="false"
            android:text="+"
            android:textColor="#00FF88"
            android:textSize="17sp"
            android:textStyle="bold" />
    </LinearLayout>

    <FrameLayout
        android:layout_width="match_parent"
        android:layout_height="0dp"
        android:layout_weight="1">

        <ListView
            android:id="@+id/schedule_list_view"
            android:layout_width="match_parent"
            android:layout_height="match_parent"
            android:cacheColorHint="#00000000"
            android:divider="@null"
            android:dividerHeight="0dp"
            android:scrollbars="none" />

        <TextView
            android:id="@+id/schedule_empty_view"
            android:layout_width="match_parent"
            android:layout_height="match_parent"
            android:gravity="center"
            android:text="No upcoming logs or events"
            android:textColor="#94A3B8"
            android:textSize="11sp" />
    </FrameLayout>
</LinearLayout>
`;

const SCHEDULE_WIDGET_ITEM_LAYOUT_XML = `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/schedule_item_root"
    android:layout_width="match_parent"
    android:layout_height="wrap_content"
    android:orientation="vertical"
    android:paddingTop="4dp"
    android:paddingBottom="1dp">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:gravity="top"
        android:orientation="horizontal"
        android:paddingBottom="5dp">

        <LinearLayout
            android:layout_width="38dp"
            android:layout_height="wrap_content"
            android:layout_marginEnd="6dp"
            android:gravity="center_horizontal"
            android:orientation="vertical">

            <TextView
                android:id="@+id/schedule_item_day_name"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:includeFontPadding="false"
                android:text="Sat"
                android:textColor="#94A3B8"
                android:textSize="9.5sp"
                android:textStyle="bold" />

            <TextView
                android:id="@+id/schedule_item_day_num"
                android:layout_width="24dp"
                android:layout_height="24dp"
                android:layout_marginTop="2dp"
                android:gravity="center"
                android:includeFontPadding="false"
                android:text="2"
                android:textColor="#F8FAFC"
                android:textSize="12sp"
                android:textStyle="bold" />
        </LinearLayout>

        <LinearLayout
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:orientation="vertical">

            <TextView
                android:id="@+id/schedule_item_attendance"
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:layout_marginBottom="3dp"
                android:background="@drawable/widget_schedule_pill_green_dark"
                android:ellipsize="end"
                android:includeFontPadding="false"
                android:maxLines="3"
                android:paddingLeft="7dp"
                android:paddingTop="4dp"
                android:paddingRight="7dp"
                android:paddingBottom="4dp"
                android:text=""
                android:textColor="#00FF88"
                android:textSize="9.5sp"
                android:textStyle="bold"
                android:visibility="gone" />

            <TextView
                android:id="@+id/schedule_item_holiday"
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:layout_marginBottom="3dp"
                android:background="@drawable/widget_schedule_pill_purple_dark"
                android:ellipsize="end"
                android:includeFontPadding="false"
                android:maxLines="2"
                android:paddingLeft="7dp"
                android:paddingTop="4dp"
                android:paddingRight="7dp"
                android:paddingBottom="4dp"
                android:text=""
                android:textColor="#E9D5FF"
                android:textSize="9.5sp"
                android:textStyle="bold"
                android:visibility="gone" />

            <TextView
                android:id="@+id/schedule_item_birthday"
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:layout_marginBottom="3dp"
                android:background="@drawable/widget_schedule_pill_pink_dark"
                android:ellipsize="end"
                android:includeFontPadding="false"
                android:maxLines="2"
                android:paddingLeft="7dp"
                android:paddingTop="4dp"
                android:paddingRight="7dp"
                android:paddingBottom="4dp"
                android:text=""
                android:textColor="#F9A8D4"
                android:textSize="9.5sp"
                android:textStyle="bold"
                android:visibility="gone" />

            <TextView
                android:id="@+id/schedule_item_event"
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:background="@drawable/widget_schedule_pill_cyan_dark"
                android:ellipsize="end"
                android:includeFontPadding="false"
                android:maxLines="2"
                android:paddingLeft="7dp"
                android:paddingTop="4dp"
                android:paddingRight="7dp"
                android:paddingBottom="4dp"
                android:text=""
                android:textColor="#BAE6FD"
                android:textSize="9.5sp"
                android:textStyle="bold"
                android:visibility="gone" />
        </LinearLayout>
    </LinearLayout>

    <TextView
        android:id="@+id/schedule_item_divider"
        android:layout_width="match_parent"
        android:layout_height="1dp"
        android:background="#2200FF88" />
</LinearLayout>
`;

const PROGUARD_RULES_CONTENT = `# WorkTrack ProGuard / R8 Keep Rules
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod

# Keep WorkTrack app classes, Capacitor plugins, and Android widgets
-keep class com.worktrack.proattendance2026.** { *; }
-keep class com.getcapacitor.** { *; }
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
    @com.getcapacitor.PluginMethod <methods>;
}

# Keep Android AppWidget receivers, RemoteViewsServices, and Activities
-keep public class * extends android.appwidget.AppWidgetProvider
-keep public class * extends android.widget.RemoteViewsService
-keep public class * extends android.app.Activity

# Keep Firebase / Play Services reflection targets
-keep class com.google.firebase.** { *; }
-dontwarn com.google.firebase.**
-dontwarn com.google.android.gms.**
-dontwarn org.apache.http.**
-dontwarn android.net.http.**
`;

function removeLegacyFilePathsXml() {
  if (fs.existsSync(FILE_PATHS_XML)) {
    fs.unlinkSync(FILE_PATHS_XML);
    console.log('Removed legacy res/xml/file_paths.xml');
  }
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

  if (!manifest.includes('android.permission.READ_CALENDAR')) {
    manifest = manifest.replace(
      '<application',
      '    <uses-permission android:name="android.permission.READ_CALENDAR" />\n\n    <application'
    );
  }

  // Strip REQUEST_INSTALL_PACKAGES permission if present (updates download directly via system browser / Chrome)
  manifest = manifest.replace(
    /[ \t]*<uses-permission[^>]*android:name="android\.permission\.REQUEST_INSTALL_PACKAGES"[^>]*\/>\r?\n?/g,
    ''
  );

  // Enforce Android security hardening on <application>
  manifest = setApplicationAttribute(manifest, 'android:allowBackup', 'false');
  manifest = setApplicationAttribute(manifest, 'android:usesCleartextTraffic', 'false');

  // Remove legacy in-app APK FileProvider block if present
  manifest = manifest.replace(
    /\s*<provider\b[^>]*android:authorities="\$\{applicationId\}\.fileprovider"[^>]*>[\s\S]*?<\/provider>\s*/g,
    '\n'
  );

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

  if (!manifest.includes('android:name=".WorkTrackScheduleWidget"')) {
    const scheduleReceiverBlock = `
        <receiver
            android:name=".WorkTrackScheduleWidget"
            android:exported="true"
            android:label="WorkTrack Agenda">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/worktrack_schedule_widget_info" />
        </receiver>
    </application>`;
    manifest = manifest.replace('</application>', scheduleReceiverBlock);
  } else {
    manifest = manifest.replace(
      /(<receiver\b[^>]*android:name="\.WorkTrackScheduleWidget"[^>]*android:exported=")[^"]*"/s,
      '$1true"'
    );
  }

  if (!manifest.includes('android:name=".WorkTrackScheduleService"')) {
    const scheduleServiceBlock = `
        <service
            android:name=".WorkTrackScheduleService"
            android:exported="false"
            android:permission="android.permission.BIND_REMOTEVIEWS" />
    </application>`;
    manifest = manifest.replace('</application>', scheduleServiceBlock);
  } else {
    manifest = manifest.replace(
      /(<service\b[^>]*android:name="\.WorkTrackScheduleService"[^>]*android:exported=")[^"]*"/s,
      '$1false"'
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
      tag.includes('.WorkTrackScheduleWidget') ||
      tag.includes('.QuickLogWidgetActivity');
    const targetValue = isAllowlisted ? 'true' : 'false';
    if (/android:exported="[^"]*"/.test(tag)) {
      return tag.replace(/android:exported="[^"]*"/, `android:exported="${targetValue}"`);
    }
    return tag.replace(/\/?>/, (end) => ` android:exported="${targetValue}"${end}`);
  });

  fs.writeFileSync(MANIFEST_PATH, manifest, 'utf8');
  console.log(
    'Updated AndroidManifest.xml (allowBackup=false, usesCleartextTraffic=false, explicit exported rules, no REQUEST_INSTALL_PACKAGES, widgets)'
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

  console.log('Configuring WorkTrack Android project (widgets, external browser updater, worktrackFixed signing & R8)...');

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
  fs.writeFileSync(SCHEDULE_WIDGET_PROVIDER_JAVA, WORKTRACK_SCHEDULE_WIDGET_SOURCE, 'utf8');
  fs.writeFileSync(SCHEDULE_WIDGET_SERVICE_JAVA, WORKTRACK_SCHEDULE_SERVICE_SOURCE, 'utf8');
  fs.writeFileSync(WIDGET_ACTIVITY_JAVA, QUICK_LOG_WIDGET_ACTIVITY_SOURCE, 'utf8');
  fs.writeFileSync(WIDGET_PLUGIN_JAVA, WORKTRACK_WIDGET_PLUGIN_SOURCE, 'utf8');
  fs.writeFileSync(MAIN_ACTIVITY_JAVA, MAIN_ACTIVITY_SOURCE, 'utf8');

  // XML resources (3x1 Analog + Digital Quick-Log Clock Widget)
  fs.writeFileSync(path.join(RES_DRAWABLE_DIR, 'widget_bg.xml'), WIDGET_BG_XML, 'utf8');
  fs.writeFileSync(path.join(RES_DRAWABLE_DIR, 'widget_bg_dark.xml'), WIDGET_BG_DARK_XML, 'utf8');
  fs.writeFileSync(path.join(RES_DRAWABLE_DIR, 'widget_bg_light.xml'), WIDGET_BG_LIGHT_XML, 'utf8');
  fs.writeFileSync(path.join(RES_DRAWABLE_DIR, 'widget_status_dot.xml'), WIDGET_STATUS_DOT_XML, 'utf8');
  for (const [fileName, xmlContent] of Object.entries(CLOCK_WIDGET_DRAWABLES)) {
    fs.writeFileSync(path.join(RES_DRAWABLE_DIR, fileName), xmlContent, 'utf8');
  }
  fs.writeFileSync(path.join(RES_LAYOUT_DIR, 'widget_worktrack_quick.xml'), WIDGET_LAYOUT_XML, 'utf8');
  fs.writeFileSync(path.join(RES_XML_DIR, 'worktrack_quick_widget_info.xml'), WIDGET_INFO_XML, 'utf8');
  fs.writeFileSync(path.join(RES_VALUES_DIR, 'styles_widget.xml'), WIDGET_STYLES_XML, 'utf8');

  // XML resources (4x2 Compact Monthly Calendar Widget)
  fs.writeFileSync(path.join(RES_DRAWABLE_DIR, 'widget_calendar_bg.xml'), CALENDAR_WIDGET_BG_XML, 'utf8');
  fs.writeFileSync(path.join(RES_DRAWABLE_DIR, 'widget_calendar_bg_dark.xml'), CALENDAR_WIDGET_BG_DARK_XML, 'utf8');
  fs.writeFileSync(path.join(RES_DRAWABLE_DIR, 'widget_calendar_bg_light.xml'), CALENDAR_WIDGET_BG_LIGHT_XML, 'utf8');
  fs.writeFileSync(path.join(RES_DRAWABLE_DIR, 'widget_calendar_cell_bg_dark.xml'), CALENDAR_WIDGET_CELL_BG_DARK_XML, 'utf8');
  fs.writeFileSync(path.join(RES_DRAWABLE_DIR, 'widget_calendar_cell_bg_light.xml'), CALENDAR_WIDGET_CELL_BG_LIGHT_XML, 'utf8');
  fs.writeFileSync(path.join(RES_DRAWABLE_DIR, 'widget_calendar_today_bg.xml'), CALENDAR_WIDGET_TODAY_BG_XML, 'utf8');
  fs.writeFileSync(path.join(RES_DRAWABLE_DIR, 'widget_calendar_today_bg_dark.xml'), CALENDAR_WIDGET_TODAY_BG_DARK_XML, 'utf8');
  fs.writeFileSync(path.join(RES_DRAWABLE_DIR, 'widget_calendar_today_bg_light.xml'), CALENDAR_WIDGET_TODAY_BG_LIGHT_XML, 'utf8');
  fs.writeFileSync(path.join(RES_DRAWABLE_DIR, 'widget_calendar_holiday_bg.xml'), CALENDAR_WIDGET_HOLIDAY_BG_XML, 'utf8');
  fs.writeFileSync(path.join(RES_DRAWABLE_DIR, 'widget_calendar_holiday_bg_dark.xml'), CALENDAR_WIDGET_HOLIDAY_BG_DARK_XML, 'utf8');
  fs.writeFileSync(path.join(RES_DRAWABLE_DIR, 'widget_calendar_holiday_bg_light.xml'), CALENDAR_WIDGET_HOLIDAY_BG_LIGHT_XML, 'utf8');
  fs.writeFileSync(path.join(RES_DRAWABLE_DIR, 'widget_calendar_dot.xml'), CALENDAR_WIDGET_DOT_XML, 'utf8');
  fs.writeFileSync(path.join(RES_LAYOUT_DIR, 'widget_worktrack_calendar.xml'), buildCalendarWidgetLayoutXml(), 'utf8');
  fs.writeFileSync(path.join(RES_XML_DIR, 'worktrack_calendar_widget_info.xml'), CALENDAR_WIDGET_INFO_XML, 'utf8');

  // XML resources (4x3 Scrollable Agenda / Schedule Widget)
  fs.writeFileSync(path.join(RES_DRAWABLE_DIR, 'widget_schedule_today_badge.xml'), SCHEDULE_WIDGET_TODAY_BADGE_XML, 'utf8');
  fs.writeFileSync(path.join(RES_DRAWABLE_DIR, 'widget_schedule_add_bg_dark.xml'), SCHEDULE_WIDGET_ADD_BG_DARK_XML, 'utf8');
  fs.writeFileSync(path.join(RES_DRAWABLE_DIR, 'widget_schedule_add_bg_light.xml'), SCHEDULE_WIDGET_ADD_BG_LIGHT_XML, 'utf8');
  for (const [fileName, xmlContent] of Object.entries(SCHEDULE_WIDGET_PILL_DRAWABLES)) {
    fs.writeFileSync(path.join(RES_DRAWABLE_DIR, fileName), xmlContent, 'utf8');
  }
  fs.writeFileSync(path.join(RES_LAYOUT_DIR, 'widget_worktrack_schedule.xml'), SCHEDULE_WIDGET_LAYOUT_XML, 'utf8');
  fs.writeFileSync(path.join(RES_LAYOUT_DIR, 'widget_schedule_item.xml'), SCHEDULE_WIDGET_ITEM_LAYOUT_XML, 'utf8');
  fs.writeFileSync(path.join(RES_XML_DIR, 'worktrack_schedule_widget_info.xml'), SCHEDULE_WIDGET_INFO_XML, 'utf8');

  removeLegacyFilePathsXml();
  updateAndroidManifest();
  updateBuildGradle();

  console.log('WorkTrack Android configuration complete.');
}

main();
