import React from "react";
import { timeSlots } from "../constants/schedule";

const TimetableGrid = ({
  timetable,
  isEditable = false,
  onEditEntry,
}) => (
  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
    {timeSlots.map((slot) => {
      const bookings = timetable.filter((t) => t.timeSlotId === slot.id);
      return (
        <div
          key={slot.id}
          className={`p-3 border rounded ${
            slot.isBreak ? "bg-gray-100" : "bg-blue-50"
          }`}
        >
          <div className="font-semibold">{slot.time}</div>
          {slot.isBreak ? (
            <div className="italic text-gray-600">{slot.label}</div>
          ) : bookings.length > 0 ? (
            bookings.map((b, i) => (
              <div
                key={`${slot.id}-${i}`}
                className="mt-1 border-t border-blue-100 pt-2 first:border-t-0 first:pt-0"
              >
                <div className="font-semibold">{b.subject}</div>
                <div>{b.faculty}</div>
                <div className="text-green-600 text-sm">{b.classroom}</div>
                {isEditable &&
                  typeof b.originalIndex === "number" &&
                  onEditEntry && (
                    <button
                      onClick={() => onEditEntry(b.originalIndex)}
                      className="mt-2 text-xs px-2 py-1 rounded bg-blue-600 text-white hover:bg-blue-700 transition-colors"
                    >
                      Edit Slot
                    </button>
                  )}
              </div>
            ))
          ) : (
            <div className="italic text-gray-400">Free</div>
          )}
        </div>
      );
    })}
  </div>
);

export default TimetableGrid;