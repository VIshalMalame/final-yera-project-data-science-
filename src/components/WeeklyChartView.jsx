import React from 'react';
import { timeSlots, days } from '../constants/schedule';

const WeeklyChartView = ({ timetable }) => (
  <div className="overflow-x-auto">
    <table className="min-w-full border border-gray-300 text-sm">
      <thead className="bg-blue-200">
        <tr>
          <th className="border px-2 py-1">Day</th>
          <th className="border px-2 py-1">Department</th>
          {timeSlots.map((slot) => (
            <th key={slot.id} className="border px-2 py-1">
              {slot.time}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {days.map((day) =>
          ["SY", "TY", "BTech"].map((dept, di) => (
            <tr key={dept + day} className="bg-white even:bg-blue-50">
              {di === 0 && (
                <td
                  rowSpan={3}
                  className="border px-2 py-1 align-top font-semibold"
                >
                  {day}
                </td>
              )}
              <td className="border px-2 py-1 font-semibold">{dept}</td>
              {timeSlots.map((slot) => {
                if (slot.isBreak)
                  return (
                    <td
                      key={slot.id}
                      className="border text-center text-gray-500"
                    >
                      {slot.label}
                    </td>
                  );
                const entries = timetable.filter(
                  (t) =>
                    t.day === day &&
                    t.department === dept &&
                    t.timeSlotId === slot.id
                );
                return (
                  <td key={slot.id} className="border px-2 py-1">
                    {entries.length > 0 ? (
                      entries.map((entry, i) => (
                        <div key={i}>
                          <div className="font-semibold">{entry.subject}</div>
                          <div>{entry.faculty}</div>
                          <div className="text-green-600 text-xs">
                            {entry.classroom}
                          </div>
                        </div>
                      ))
                    ) : (
                      "—"
                    )}
                  </td>
                );
              })}
            </tr>
          ))
        )}
      </tbody>
    </table>
  </div>
);

export default WeeklyChartView;