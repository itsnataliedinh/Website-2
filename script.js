let city = "";
let airQuality = null;
let particles = [];
let apiKey = "b71e0e4299a986582f38ae72b4c1ecf0"; 

// set OpenWeather variables to chosen colors
const pollutantColors = {
  so2:  "#EBE048",
  no2:  "#5e0288",
  pm10: "#e99221",
  pm2_5: "#ae0a0a",
  o3:  "#15539f",
  co:  "#a1d905"
};
// find AQI & pass parameter into label variable
function getAQIDescription(aqi) {
  const aqiLabels = {
    1: "Good",
    2: "Fair",
    3: "Moderate",
    4: "Poor",
    5: "Very Poor"
  };
  return aqiLabels[aqi] || "";
}
const aqiMultipliers = { //multiply by actual # of particles, show reduced percentage
  1: 0.3,
  2: 0.6,
  3: 1.0, // moderate, standard
  4: 1.5, 
  5: 2.2 
};
let pollutantFilters = {
  so2: true, //for toggle effect
  no2: true,
  pm10: true,
  pm2_5: true,
  o3: true,
  co: true
};
const pollutantNames = { //used to reduce() -> lists top pollutant
  so2: "Sulfur Dioxide (SO₂)",
  no2: "Nitrogen Dioxide (NO₂)",
  pm10: "Particulate Matter (PM10)",
  pm2_5: "Particulate Matter (PM2.5)",
  o3: "Ozone (O₃)",
  co: "Carbon Monoxide (CO)"
};
/*


----- MAIN LOGIC: ------ */
document.addEventListener("DOMContentLoaded", () => {
  // modify the DOM
  const input = document.getElementById("cityInput");
  const button = document.getElementById("searchButton");
  const aqiLabel = document.getElementById("aqiLabel");
  const bubble = document.getElementById("bubble");
  const warningBackdrop = document.getElementById("warningBackdrop");
  const warningText = document.getElementById("warningText");
  const majorPollutantEl = document.getElementById("majorPollutant");

  // Use canvas-- dynamic way to paint with JS rather than div
  const canvas = document.getElementById("particleCanvas");
  const ctx = canvas.getContext("2d");

  function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);

  // TOGGLE EFFECT: loops through each pollutnt in legend
  document.querySelectorAll("#particleKey tr").forEach(row => {
  const type = row.dataset.type; 
     //place toggle before search function, can search w/ filters

  row.addEventListener("click", () => {
    pollutantFilters[type] = !pollutantFilters[type]; // toggle true/false

    row.classList.toggle("disabled");
    // update particles
    getAirQuality(city);
  });
}); 

  button.addEventListener("click", () => {
    getAirQuality(input.value);
  });

  input.addEventListener("keypress", (e) => {
      if (e.key === "Enter"){
        getAirQuality(input.value);
      } 
    });

  // TWO API REQUESTS: need to convert city name into long & lat using API
  // then plug coordinates to find air quality data

  async function getAirQuality(cityName){
    if (!cityName) return;
    city = cityName;

    try {
      let geoURL = `https://api.openweathermap.org/geo/1.0/direct?q=${cityName}&limit=1&appid=${apiKey}`;
      let geoResponse = await fetch(geoURL);
      let geoData = await geoResponse.json();

      if (geoData.length === 0) {
        alert("City not found! Try agin."); // error catching
      return;
      }
      let { lat, lon } = geoData[0]; //USe destructre method

      let airURL = `https://api.openweathermap.org/data/2.5/air_pollution?lat=${lat}&lon=${lon}&appid=${apiKey}`;
      let airResponse = await fetch(airURL);
      let airData = await airResponse.json();

      airQuality = airData.list[0].main.aqi;
      const description = getAQIDescription(airQuality);
      
      const aqiBackdrop = document.getElementById("aqiBackdrop");

      //transform string eleemnt
      document.getElementById("aqiBackdrop").style.display = "block";
      aqiBackdrop.querySelector(".cityName").textContent = city.toUpperCase();
      aqiBackdrop.querySelector(".aqiLevel").textContent =
        `AQI: ${airQuality}   (${description})`;

      // add mask warning here
      if (airQuality === 5) {
        warningText.textContent = "Warning: It's best to wear a mask";
        warningBackdrop.style.display = "block";
        } else {
          warningBackdrop.style.display = "none";
        }
      const pollutants = airData.list[0].components; //define varaible based on data from API
         console.log("Pollutants:", pollutants);

      // ARRAY METHOD: use reduce to find highest pollutant
      const [worstKey, worstValue] = Object.entries(pollutants).reduce( //object.entries --> converts into array with key/ value pairs
        (maxEntry, currentEntry) => {
          return currentEntry[1] > maxEntry[1] ? currentEntry : maxEntry;
        } //checks which value is higher
      );
      const worstName = pollutantNames[worstKey] 
      //update string
      majorPollutantEl.textContent = `Major pollutant: ${worstName} (${worstValue.toFixed(2)} µg/m³)`;
      

      // ---------------------------
      // UPDATE LEGEND (pollutant concentration)
      document.querySelectorAll("#particleKey tr").forEach(row => {
      const type = row.dataset.type;

        // Skip rows that dosn't match API
        if (!pollutants[type]) {
            row.querySelector(".concentration").textContent = "--";
            return;
        }
        // max 2 decimal places
        const formatted = pollutants[type].toFixed(2);
        row.querySelector(".concentration").textContent = `${formatted} µg/m³`;
      });

      drawParticles(pollutants);
    } 
    catch (err) { // error catching
      console.error("Error fetching data:", err);
      alert("Error fetching data. Please try again.");
    }
  }
  

    function drawParticles(components) {
    particles = [];

    for (let pollutant in components) {
      // checks if user disable item
      if (!pollutantFilters[pollutant]) continue;
      //loops thru pollutants to see which colors match, skips over ones that are not
      if (!pollutantColors[pollutant]) continue;
      

      // checks the recorded concentration level
      const value = components[pollutant];
      const baseCount = Math.round(value);

      //AQI multiplier control particle range:
      // 1= less particles, 5= more prticles
      const multiplier = aqiMultipliers[airQuality] || 1;
      const newCount = Math.round(baseCount * multiplier); // decimals converted to integer
      const count = Math.min(newCount, 100); //limit 100 on screen

    

      // create particles for a pollutant type, loops
      for (let i = 0; i < count; i++) {
        particles.push(
          new Particle(pollutant, pollutantColors[pollutant], canvas, ctx)
        );
      }
    }
  }

  // animation loop
  function animate() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (let p of particles) {
      p.update();
      p.draw();
    }

    requestAnimationFrame(animate);
  }
  animate();
});

class Particle {
  constructor(type, color, canvas, ctx) {
    this.type = type;
    this.color = color; 
    this.canvas = canvas;
    this.ctx = ctx;

    this.x = Math.random() * this.canvas.width;
    this.y = Math.random() * this.canvas.height * 0.8;
    this.r = 8;
    this.vx = (Math.random() - 0.5) * 1.5;
    this.vy = (Math.random() - 0.5) * 1;
  }

  update() {
    this.x += this.vx;
    this.y += this.vy;

    
    if (this.x < 0 || this.x > this.canvas.width) this.vx *= -1;
    if (this.y < 0 || this.y > this.canvas.height * 0.6) this.vy *= -1;
  }

  draw() {
    this.ctx.beginPath();
    this.ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2);
    this.ctx.fillStyle = this.color;
    this.ctx.fill();
  }
}





