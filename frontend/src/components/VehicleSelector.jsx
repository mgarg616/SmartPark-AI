import React from 'react';
import { Car, Truck, Bike } from 'lucide-react';

const VEHICLE_CATEGORIES = [
  {
    id: '4XL car',
    label: '4XL Car',
    sublabel: 'Luxury / Full-Size SUV',
    specs: 'Length > 5.1m | Height > 1.9m | Wide Bay Required',
    icon: Truck
  },
  {
    id: '7-seater car',
    label: '7-Seater Car',
    sublabel: 'Standard MUV / SUV',
    specs: 'Standard Car Bay | Clearance >= 2.0m Check',
    icon: Car
  },
  {
    id: 'Scooter / Activa',
    label: 'Scooter / Activa',
    sublabel: 'Compact Two-Wheeler',
    specs: 'Dedicated 2-Wheeler Bay | Agile Access',
    icon: Bike
  },
  {
    id: 'Motorcycle / bike',
    label: 'Motorcycle / Bike',
    sublabel: 'Standard Two-Wheeler',
    specs: 'Paved Surface | Gated / Monitored Entry Recommended',
    icon: Bike
  }
];

export default function VehicleSelector({ selectedVehicle, onSelectVehicle }) {
  return (
    <div className="vehicle-selector-bar">
      <span className="vehicle-label">Vehicle Category:</span>
      <div className="vehicle-options">
        {VEHICLE_CATEGORIES.map((v) => {
          const IconComp = v.icon;
          const isActive = selectedVehicle === v.id;
          return (
            <button
              key={v.id}
              className={`vehicle-btn ${isActive ? 'active' : ''}`}
              onClick={() => onSelectVehicle(v.id)}
              title={`${v.label}: ${v.specs}`}
            >
              <IconComp size={16} />
              <span>{v.label}</span>
              {isActive && (
                <span style={{ fontSize: '0.7rem', opacity: 0.85, marginLeft: '0.2rem' }}>
                  ✓
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
