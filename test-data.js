// Simuler les données reçues de l'API
const apiData = [
  {
    "id": 23,
    "hour": "05h-06h",
    "team_number": 1,
    "quantity_produced": null,
    "quantity_compliant": null,
    "downtime_justified": 1
  }
];

// Simuler le code frontend
const data = apiData[0];
console.log("🔍 Données brutes:", data);
console.log("🔍 typeof quantity_produced:", typeof data.quantity_produced);
console.log("🔍 quantity_produced === null:", data.quantity_produced === null);
console.log("🔍 quantity_produced === undefined:", data.quantity_produced === undefined);

const quantityProduced = (data.quantity_produced !== null && data.quantity_produced !== undefined) ? data.quantity_produced : null;
console.log("🔍 Après transformation:", quantityProduced);

const inputValue = quantityProduced !== null && quantityProduced !== undefined ? quantityProduced : '';
console.log("🔍 Valeur qui sera dans l'input:", inputValue);
console.log("🔍 Type de la valeur input:", typeof inputValue);
