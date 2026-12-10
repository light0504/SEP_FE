import { useEffect, useState } from "react";
import type { ApiTrip, SlotDemand, TripCreatePreset } from "../types/transport";
import type { AdminGet, AdminWrite } from "../services/apiClient";
import {
  addDays,
  dateLabel,
  startOfWeek,
  todayVN,
  weekdays,
} from "../utils/calendar";
import SlotDetailsModal from "./slots/SlotDetailsModal";
import { useSemester } from "../context/SemesterContext";
import { slotOptions } from "../utils/academicCalendar";

export default function WeeklyTripCalendar({
  trips,
  week,
  setWeek,
  busy,
  error,
  onToggle,
  request,
  write,
  onUpdated,
  onBusy,
  onArrangeTrip,
}: {
  onArrangeTrip: (preset: TripCreatePreset) => void;
  onBusy: (busy: boolean) => void;
  write: AdminWrite;
  onUpdated: (trip: ApiTrip) => void;
  request: AdminGet;
  trips: ApiTrip[];
  week: string;
  setWeek: (week: string) => void;
  busy: boolean;
  error: string;
  onToggle: (trip: ApiTrip) => void;
}) {
  const { semester } = useSemester();
  const [cell, setCell] = useState<{ date: string; slot: number } | null>(null);
  const [demand, setDemand] = useState<SlotDemand[]>([]);
  const [demandLoading, setDemandLoading] = useState(true);
  const [demandError, setDemandError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setDemandLoading(true);
    setDemandError("");
    request<SlotDemand[]>(
      "/admin/demand?from=" + week + "&to=" + addDays(week, 6),
      controller.signal,
    )
      .then((data) => {
        if (!controller.signal.aborted) setDemand(data);
      })
      .catch((reason) => {
        if (!controller.signal.aborted)
          setDemandError(
            reason instanceof Error ? reason.message : "Không thể tải số liệu.",
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setDemandLoading(false);
      });
    return () => controller.abort();
  }, [request, week, trips, attempt]);
  const days = Array.from({ length: 7 }, (_, index) => addDays(week, index));
  const slots = [
    ...new Set([
      ...days.flatMap((day) => slotOptions(semester, day).map((s) => s.slot)),
      ...trips.filter((t) => days.includes(t.date)).map((t) => t.slot),
      ...demand
        .filter((d) => days.includes(d.date) && d.wishlistCount > 0)
        .map((d) => d.slot),
    ]),
  ].sort((a, b) => a - b);
  const label = (day: string, slot: number) =>
    slotOptions(semester, day).find((s) => s.slot === slot)?.label;
  const matches = (date: string, slot: number, source = trips) =>
    source
      .filter((trip) => trip.date === date && trip.slot === slot)
      .sort((a, b) => a.time.localeCompare(b.time));
  const summary = (date: string, slot: number) =>
    !demandLoading && !demandError
      ? demand.find((row) => row.date === date && row.slot === slot)
      : undefined;
  return (
    <section className="panel weekly-calendar">
      <div className="week-toolbar">
        <div className="week-navigation">
          <button
            className="secondary-button"
            aria-label="Tuần trước"
            onClick={() => setWeek(addDays(week, -7))}
          >
            ‹
          </button>
          <button
            className="secondary-button"
            onClick={() => setWeek(startOfWeek(todayVN()))}
          >
            Tuần này
          </button>
          <button
            className="secondary-button"
            aria-label="Tuần sau"
            onClick={() => setWeek(addDays(week, 7))}
          >
            ›
          </button>
        </div>
        <strong>
          {dateLabel(week)} – {dateLabel(days[6])}
        </strong>
        <input
          type="date"
          aria-label="Chọn tuần"
          value={week}
          onChange={(event) => {
            if (event.target.value) setWeek(startOfWeek(event.target.value));
          }}
        />
      </div>
      {demandError ? (
        <div className="demand-error">
          <p role="alert" className="operation-error">
            {demandError}
          </p>
          <button
            className="secondary-button"
            onClick={() => setAttempt((value) => value + 1)}
          >
            Tải lại số liệu
          </button>
        </div>
      ) : null}
      <div className="table-scroll">
        <table className="week-table">
          <caption className="users-sr-only">
            Số chuyến, người đã đặt và wishlist theo ngày/slot trên toàn bộ
            tuyến
          </caption>
          <thead>
            <tr>
              <th scope="col">SLOT</th>
              {days.map((day, index) => (
                <th
                  key={day}
                  scope="col"
                  className={day === todayVN() ? "current-day" : ""}
                >
                  {weekdays[index]}
                  <small>{dateLabel(day).slice(0, 5)}</small>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {slots.map((slot) => (
              <tr key={slot}>
                <th scope="row">
                  {days.every(
                    (day) => label(day, slot) === label(days[0], slot),
                  )
                    ? (label(days[0], slot) ?? "Slot " + slot)
                    : "Slot " + slot}
                </th>
                {days.map((day) => {
                  const items = matches(day, slot, trips),
                    paused = items.filter(
                      (item) => item.status === "PAUSED",
                    ).length;
                  const counts = summary(day, slot),
                    hasData = items.length > 0 || !!counts?.wishlistCount;
                  if (!label(day, slot) && !hasData)
                    return <td key={day}>—</td>;
                  return (
                    <td
                      key={day}
                      className={day === todayVN() ? "current-day" : ""}
                    >
                      <button
                        className={
                          "calendar-slot " + (hasData ? "has-trips" : "")
                        }
                        disabled={
                          !hasData ||
                          (!!semester &&
                            (day < semester.startDate ||
                              day > semester.endDate))
                        }
                        aria-label={
                          dateLabel(day) +
                          ", slot " +
                          slot +
                          ", " +
                          items.length +
                          " chuyến, " +
                          (counts?.passengerCount ?? "chưa tải") +
                          " người đặt, " +
                          (counts?.wishlistCount ?? "chưa tải") +
                          " wishlist"
                        }
                        onClick={() => setCell({ date: day, slot })}
                      >
                        <strong>{items.length} chuyến</strong>
                        <span>{counts?.passengerCount ?? "—"} người đặt</span>
                        {!!counts?.wishlistCount && (
                          <span>{counts.wishlistCount} wishlist</span>
                        )}
                        {paused ? <small>{paused} tạm dừng</small> : null}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {cell && (
        <SlotDetailsModal
          key={cell.date + "/" + cell.slot}
          date={cell.date}
          slot={cell.slot}
          trips={matches(cell.date, cell.slot)}
          demand={summary(cell.date, cell.slot)}
          request={request}
          write={write}
          busy={busy}
          error={error}
          onClose={() => setCell(null)}
          onToggle={onToggle}
          onUpdated={onUpdated}
          onBusy={onBusy}
          onArrangeTrip={(preset) => {
            setCell(null);
            onArrangeTrip(preset);
          }}
        />
      )}
    </section>
  );
}
