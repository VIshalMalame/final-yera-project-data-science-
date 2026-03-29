import React, { useState } from 'react';

const AdminInputForm = ({ onGenerate }) => {
  const [inputs, setInputs] = useState({
    SY: {
      lectureSubjects: ["OOP", "DBMS", "DS"],
      practicalSubjects: ["OOP Lab", "DBMS Lab", "DS Lab"],
      faculty: ["Alice", "Bob", "Charlie"],
      labs: 3
    },
    TY: {
      lectureSubjects: ["ML", "AI", "JAVA"],
      practicalSubjects: ["ML Lab", "AI Lab", "JAVA Lab"],
      faculty: ["David", "Eve", "Frank"],
      labs: 3
    },
    BTech: {
      lectureSubjects: ["DL", "R", "CNS"],
      practicalSubjects: ["DL Lab", "R Lab", "CNS Lab"],
      faculty: ["Grace", "Heidi", "Ivan"],
      labs: 3
    }
  });

  const handleChange = (dept, field, val) => {
    setInputs({
      ...inputs,
      [dept]: { ...inputs[dept], [field]: val.split(",").map((v) => v.trim()) }
    });
  };

  const handleNumberChange = (dept, field, val) => {
    setInputs({
      ...inputs,
      [dept]: { ...inputs[dept], [field]: parseInt(val) }
    });
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onGenerate(inputs);
      }}
      className="bg-white p-6 rounded-xl shadow-lg space-y-6"
    >
      <h2 className="text-xl font-bold mb-4">Enter Department Details</h2>
      {["SY", "TY", "BTech"].map((dept) => (
        <div key={dept} className="border p-4 rounded">
          <h3 className="font-semibold mb-2">{dept} Department</h3>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label>Lecture Subjects</label>
              <input
                type="text"
                value={inputs[dept].lectureSubjects.join(", ")}
                onChange={(e) =>
                  handleChange(dept, "lectureSubjects", e.target.value)
                }
                className="border w-full px-2 py-1 rounded"
              />
            </div>
            <div>
              <label>Practical Subjects</label>
              <input
                type="text"
                value={inputs[dept].practicalSubjects.join(", ")}
                onChange={(e) =>
                  handleChange(dept, "practicalSubjects", e.target.value)
                }
                className="border w-full px-2 py-1 rounded"
              />
            </div>
            <div>
              <label>Faculty Names</label>
              <input
                type="text"
                value={inputs[dept].faculty.join(", ")}
                onChange={(e) =>
                  handleChange(dept, "faculty", e.target.value)
                }
                className="border w-full px-2 py-1 rounded"
              />
            </div>
            <div>
              <label>Number of Labs</label>
              <input
                type="number"
                min="1"
                value={inputs[dept].labs}
                onChange={(e) =>
                  handleNumberChange(dept, "labs", e.target.value)
                }
                className="border w-full px-2 py-1 rounded"
              />
            </div>
          </div>
        </div>
      ))}
      <button className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700">
        Generate Timetable
      </button>
    </form>
  );
};

export default AdminInputForm;