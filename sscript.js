// Spin Wheel component using HTML5 Canvas + vanilla JS (ES6).
// Dibuat modular dan mudah diintegrasikan ke proyek lain.

(function () {
	"use strict";

	/**
	 * Utility: simple linear congruential generator for slightly more stable
	 * randomness across some older browsers (fallback to Math.random).
	 */
	function createRng(seed) {
		if (typeof seed !== "number" || !isFinite(seed)) {
			return Math.random;
		}
		let state = seed >>> 0;
		return function () {
			// LCG parameters (Numerical Recipes)
			state = (1664525 * state + 1013904223) >>> 0;
			return state / 0xffffffff;
		};
	}

	/**
	 * Easing function (easeOutCubic) for realistic deceleration.
	 * t: 0..1 -> progress.
	 */
	function easeOutCubic(t) {
		return 1 - Math.pow(1 - t, 3);
	}

	/**
	 * SpinWheel class
	 * Public API:
	 *   - setItems(arrayOfStrings)
	 *   - spin()
	 *   - onResult: callback(item, index)
	 */
	class SpinWheel {
		constructor(canvas) {
			if (!canvas || !canvas.getContext) {
				throw new Error("Canvas tidak tersedia atau tidak valid.");
			}

			this.canvas = canvas;
			this.ctx = canvas.getContext("2d");

			// Items dan state
			this.items = ["Item 1", "Item 2", "Item 3", "Item 4"]; // default
			this.rotation = 0; // radian
			this.isSpinning = false;
			this.spinStartTime = 0;
			this.spinDuration = 0; // ms
			this.startAngle = 0;
			this.targetAngle = 0;
			this.onResult = null;
			this.durationMode = "normal"; // "short" | "normal" | "long"

			// RNG dengan seed dari waktu sekarang (fallback Math.random)
			this.rng = createRng(Date.now());

			// Resize handling: jaga canvas resolusi tinggi di layar besar.
			this.resizeToDisplaySize();
			window.addEventListener("resize", () => this.resizeToDisplaySize());

			this.draw();
		}

		/**
		 * Atur item baru dan gambar ulang.
		 */
		setItems(items) {
			if (!Array.isArray(items)) return;
			const cleaned = items
				.map((s) => (typeof s === "string" ? s.trim() : ""))
				.filter((s) => s.length > 0);

			if (cleaned.length < 2) {
				// Minimal 2 item; fallback default jika kurang.
				this.items = ["Item 1", "Item 2"];
			} else if (cleaned.length > 50) {
				this.items = cleaned.slice(0, 50);
			} else {
				this.items = cleaned;
			}

			// Reset rotation agar tampilan konsisten.
			this.rotation = 0;
			this.draw();
		}

		/**
		 * Hitung ukuran canvas mengikuti element size (responsif) dan
		 * sesuaikan resolusi untuk layar high-DPI.
		 */
		resizeToDisplaySize() {
			const rect = this.canvas.getBoundingClientRect();
			// Fallback sederhana jika getBoundingClientRect gagal.
			const width = rect.width || this.canvas.width;
			const height = rect.height || this.canvas.height;

			const devicePixelRatio = window.devicePixelRatio || 1;
			const displayWidth = Math.round(width * devicePixelRatio);
			const displayHeight = Math.round(height * devicePixelRatio);

			if (this.canvas.width !== displayWidth || this.canvas.height !== displayHeight) {
				this.canvas.width = displayWidth;
				this.canvas.height = displayHeight;
			}

			this.draw();
		}

		/**
		 * Mulai animasi spin menuju item acak.
		 */
		spin() {
			if (this.isSpinning || this.items.length < 2) return;

			this.isSpinning = true;
			this.spinStartTime = performance.now ? performance.now() : Date.now();

			// Tentukan hasil acak (index segment).
			const randomIndex = Math.floor((this.rng() || Math.random()) * this.items.length);

			// Hitung sudut setiap segmen.
			const segmentAngle = (Math.PI * 2) / this.items.length;

			// Pointer berada pada sudut -90 derajat (atas). Kita ingin
			// "center" segmen terpilih berada di sana.
			const pointerAngle = -Math.PI / 2;
			const targetSegmentCenter = randomIndex * segmentAngle + segmentAngle / 2;

			// Tambahkan beberapa putaran penuh agar animasi lebih dramatis (mis: 5–7 putaran).
			const fullTurns = 5 + Math.floor((this.rng() || Math.random()) * 3); // 5..7 putaran
			const extraRotation = fullTurns * 2 * Math.PI;

			this.startAngle = this.rotation;
			this.targetAngle = extraRotation + (pointerAngle - targetSegmentCenter);

			// Durasi spin tergantung mode.
			let baseMin = 4000;
			let baseMax = 6000;
			if (this.durationMode === "short") {
				baseMin = 2500;
				baseMax = 3500;
			} else if (this.durationMode === "long") {
				baseMin = 6000;
				baseMax = 8000;
			}
			this.spinDuration = baseMin + Math.floor((this.rng() || Math.random()) * (baseMax - baseMin));

			const animate = (now) => {
				if (!this.isSpinning) return;

				const currentTime = now || (performance.now ? performance.now() : Date.now());
				const elapsed = currentTime - this.spinStartTime;
				const t = Math.min(1, elapsed / this.spinDuration);
				const eased = easeOutCubic(t);

				this.rotation = this.startAngle + (this.targetAngle - this.startAngle) * eased;
				this.draw();

				if (t < 1) {
					(window.requestAnimationFrame || function (cb) { return setTimeout(cb, 16); })(animate);
				} else {
					this.isSpinning = false;
					this.rotation = this.targetAngle;
					this.draw();

					const index = this.getCurrentIndex();
					const item = this.items[index];
					if (typeof this.onResult === "function") {
						try {
							this.onResult(item, index);
						} catch (e) {
							// Hindari mematikan aplikasi karena callback error.
							if (window && window.console && console.error) {
								console.error("SpinWheel onResult error", e);
							}
						}
					}
				}
			};

			(window.requestAnimationFrame || function (cb) { return setTimeout(cb, 16); })(animate);
		}

		/**
		 * Hitung index segmen yang saat ini berada di bawah pointer.
		 */
		getCurrentIndex() {
			const n = this.items.length;
			if (n === 0) return 0;

			const segmentAngle = (Math.PI * 2) / n;
			const pointerAngle = -Math.PI / 2;

			// Sudut absolut yang menghadap ke pointer.
			let angleToPointer = pointerAngle - this.rotation;
			angleToPointer = ((angleToPointer % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);

			// Pusat segmen ke-k berada di (k + 0.5) * segmentAngle.
			const idx = Math.floor(angleToPointer / segmentAngle);
			return Math.min(n - 1, Math.max(0, idx));
		}

		/**
		 * Gambar roda berdasarkan `this.items` dan `this.rotation`.
		 */
		draw() {
			const ctx = this.ctx;
			if (!ctx) return;

			const { width, height } = this.canvas;
			const cx = width / 2;
			const cy = height / 2;
			const radius = Math.min(width, height) * 0.45;

			ctx.clearRect(0, 0, width, height);

			if (!this.items || this.items.length === 0) {
				ctx.fillStyle = "#0f172a";
				ctx.beginPath();
				ctx.arc(cx, cy, radius, 0, Math.PI * 2);
				ctx.fill();
				return;
			}

			const n = this.items.length;
			const segmentAngle = (Math.PI * 2) / n;

			// Gambar segmen.
			for (let i = 0; i < n; i++) {
				const startAngle = this.rotation + i * segmentAngle;
				const endAngle = startAngle + segmentAngle;

				// Warna otomatis dengan HSL.
				const hue = (i * 360) / n;
				ctx.fillStyle = `hsl(${hue}, 70%, 55%)`;

				ctx.beginPath();
				ctx.moveTo(cx, cy);
				ctx.arc(cx, cy, radius, startAngle, endAngle, false);
				ctx.closePath();
				ctx.fill();

				// Garis pemisah
				ctx.strokeStyle = "rgba(15,23,42,0.85)";
				ctx.lineWidth = Math.max(1, radius * 0.01);
				ctx.stroke();
			}

			// Gambar teks label.
			ctx.fillStyle = "#0b1120";
			ctx.textAlign = "center";
			ctx.textBaseline = "middle";
			ctx.font = `${Math.max(12, radius * 0.09)}px system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`;

			for (let i = 0; i < n; i++) {
				const startAngle = this.rotation + i * segmentAngle;
				const angle = startAngle + segmentAngle / 2;

				// Posisi teks di tengah radius.
				const textRadius = radius * 0.62;
				const x = cx + Math.cos(angle) * textRadius;
				const y = cy + Math.sin(angle) * textRadius;

				ctx.save();
				ctx.translate(x, y);
				ctx.rotate(angle + Math.PI / 2); // supaya teks kurang lebih tegak.

				let label = String(this.items[i]);
				// Pangkas teks terlalu panjang.
				if (label.length > 20) {
					label = label.slice(0, 20) + "…";
				}

				ctx.fillText(label, 0, 0);
				ctx.restore();
			}

			// Lingkaran tengah.
			ctx.beginPath();
			ctx.arc(cx, cy, radius * 0.15, 0, Math.PI * 2, false);
			const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius * 0.15);
			grad.addColorStop(0, "#020617");
			grad.addColorStop(1, "#0f172a");
			ctx.fillStyle = grad;
			ctx.fill();
		}
	}

	// --- Inisialisasi pada contoh HTML ---

	function initDemo() {
		const canvas = document.getElementById("wheelCanvas");
		if (!canvas || !canvas.getContext) {
			return;
		}

		const spinButton = document.getElementById("spinButton");
		const applyButton = document.getElementById("applyButton");
		const itemsInput = document.getElementById("itemsInput");
		const itemsTableBody = document.getElementById("itemsTableBody");
		const newItemInput = document.getElementById("newItemInput");
		const addItemButton = document.getElementById("addItemButton");
		const clearAllButton = document.getElementById("clearAllButton");
		const resultMessage = document.getElementById("resultMessage");
		const resultDisplay = document.getElementById("resultDisplay");
		const popup = document.getElementById("resultPopup");
		const popupText = document.getElementById("resultPopupText");
		const popupClose = document.getElementById("resultPopupClose");
		const removeOnSelect = document.getElementById("removeOnSelect");
		const shuffleOnApply = document.getElementById("shuffleOnApply");
		const soundEnabled = document.getElementById("soundEnabled");
		const durationSelect = document.getElementById("durationSelect");
		const presetsPanel = document.querySelectorAll(".preset-buttons button[data-preset]");
		const historyList = document.getElementById("historyList");
		const clearHistoryButton = document.getElementById("clearHistoryButton");
		const spinCounter = document.getElementById("spinCounter");
		const itemCounter = document.getElementById("itemCounter");
		const particlesCanvas = document.getElementById("particlesCanvas");
		const confettiCanvas = document.getElementById("confettiCanvas");

		const wheel = new SpinWheel(canvas);

		// Ekspose sedikit ke window agar bisa digunakan dari luar.
		window.spinWheel = wheel;

		let totalSpins = 0;

		// Particles animation
		let particles = [];
		let confetti = [];

		function setupParticles() {
			if (!particlesCanvas) return;
			const rect = canvas.getBoundingClientRect();
			particlesCanvas.width = rect.width * 2;
			particlesCanvas.height = rect.height * 2;
			const ctx = particlesCanvas.getContext("2d");
			
			function createParticle() {
				return {
					x: Math.random() * particlesCanvas.width,
					y: Math.random() * particlesCanvas.height,
					size: Math.random() * 2 + 1,
					speedX: (Math.random() - 0.5) * 0.5,
					speedY: (Math.random() - 0.5) * 0.5,
					opacity: Math.random() * 0.5 + 0.2
				};
			}

			for (let i = 0; i < 30; i++) {
				particles.push(createParticle());
			}

			function animateParticles() {
				if (!ctx) return;
				ctx.clearRect(0, 0, particlesCanvas.width, particlesCanvas.height);
				
				particles.forEach(p => {
					ctx.fillStyle = `rgba(34, 197, 94, ${p.opacity})`;
					ctx.beginPath();
					ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
					ctx.fill();
					
					p.x += p.speedX;
					p.y += p.speedY;
					
					if (p.x < 0 || p.x > particlesCanvas.width) p.speedX *= -1;
					if (p.y < 0 || p.y > particlesCanvas.height) p.speedY *= -1;
				});
				
				requestAnimationFrame(animateParticles);
			}
			
			animateParticles();
		}

		function launchConfetti() {
			if (!confettiCanvas) return;
			const rect = canvas.getBoundingClientRect();
			confettiCanvas.width = rect.width * 2;
			confettiCanvas.height = rect.height * 2;
			const ctx = confettiCanvas.getContext("2d");
			
			confetti = [];
			const colors = ["#22c55e", "#3b82f6", "#f97316", "#eab308", "#ec4899"];
			
			for (let i = 0; i < 100; i++) {
				confetti.push({
					x: confettiCanvas.width / 2,
					y: confettiCanvas.height / 2,
					size: Math.random() * 8 + 4,
					speedX: (Math.random() - 0.5) * 15,
					speedY: (Math.random() - 0.5) * 15 - 5,
					color: colors[Math.floor(Math.random() * colors.length)],
					rotation: Math.random() * 360,
					rotationSpeed: (Math.random() - 0.5) * 10,
					gravity: 0.3,
					life: 100
				});
			}
			
			function animateConfetti() {
				if (!ctx || confetti.length === 0) return;
				
				ctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
				
				confetti = confetti.filter(c => {
					c.speedY += c.gravity;
					c.x += c.speedX;
					c.y += c.speedY;
					c.rotation += c.rotationSpeed;
					c.life--;
					
					ctx.save();
					ctx.translate(c.x, c.y);
					ctx.rotate((c.rotation * Math.PI) / 180);
					ctx.globalAlpha = c.life / 100;
					ctx.fillStyle = c.color;
					ctx.fillRect(-c.size / 2, -c.size / 2, c.size, c.size);
					ctx.restore();
					
					return c.life > 0 && c.y < confettiCanvas.height + 50;
				});
				
				if (confetti.length > 0) {
					requestAnimationFrame(animateConfetti);
				}
			}
			
			animateConfetti();
		}

		setupParticles();

		// Isi default di textarea.
		const defaultItems = [
			"Hadiah Utama",
			"Voucher 50%",
			"Voucher 25%",
			"Coba Lagi",
			"Merchandise",
			"Snack Gratis",
		];
		wheel.setItems(defaultItems);

		// Render table dari items
		function renderTable() {
			if (!itemsTableBody) return;
			itemsTableBody.innerHTML = "";
			
			wheel.items.forEach((item, index) => {
				const row = document.createElement("tr");
				row.innerHTML = `
					<td>${index + 1}</td>
					<td class="item-name-cell">
						<input type="text" value="${item.replace(/"/g, "&quot;")}" data-index="${index}" class="item-input" maxlength="50" />
					</td>
					<td>
						<button class="btn-delete-item" data-index="${index}">
							<svg width="14" height="14" viewBox="0 0 24 24" fill="none">
								<path d="M6 18L18 6M6 6l12 12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
							</svg>
						</button>
					</td>
				`;
				itemsTableBody.appendChild(row);
			});
			
			if (itemCounter) {
				itemCounter.textContent = wheel.items.length;
			}
			
			// Attach event listeners
			const itemInputs = itemsTableBody.querySelectorAll(".item-input");
			itemInputs.forEach(input => {
				input.addEventListener("change", function() {
					updateItemFromTable();
				});
				input.addEventListener("keypress", function(e) {
					if (e.key === "Enter") {
						this.blur();
					}
				});
			});
			
			const deleteButtons = itemsTableBody.querySelectorAll(".btn-delete-item");
			deleteButtons.forEach(btn => {
				btn.addEventListener("click", function() {
					const index = parseInt(this.getAttribute("data-index"));
					deleteItem(index);
				});
			});
		}

		function updateItemFromTable() {
			if (!itemsTableBody) return;
			const inputs = itemsTableBody.querySelectorAll(".item-input");
			const newItems = [];
			inputs.forEach(input => {
				const value = input.value.trim();
				if (value) {
					newItems.push(value);
				}
			});
			wheel.setItems(newItems);
			renderTable();
			saveSettings();
		}

		function deleteItem(index) {
			const currentItems = [...wheel.items];
			if (index >= 0 && index < currentItems.length && currentItems.length > 2) {
				currentItems.splice(index, 1);
				wheel.setItems(currentItems);
				renderTable();
				saveSettings();
			} else if (currentItems.length <= 2) {
				alert("Minimal 2 item harus ada!");
			}
		}

		function addNewItem() {
			if (!newItemInput) return;
			const value = newItemInput.value.trim();
			if (!value) return;
			
			const currentItems = [...wheel.items];
			if (currentItems.length >= 50) {
				alert("Maksimal 50 item!");
				return;
			}
			
			currentItems.push(value);
			wheel.setItems(currentItems);
			renderTable();
			newItemInput.value = "";
			newItemInput.focus();
			saveSettings();
		}

		function clearAllItems() {
			if (confirm("Hapus semua item dan reset ke default?")) {
				wheel.setItems(defaultItems);
				renderTable();
				saveSettings();
			}
		}

		renderTable();

		// Sederhana: load preferensi lokal (jika ada).
		try {
			const stored = window.localStorage && localStorage.getItem("spinwheel-settings");
			if (stored) {
				const cfg = JSON.parse(stored);
				if (removeOnSelect && typeof cfg.removeOnSelect === "boolean") {
					removeOnSelect.checked = cfg.removeOnSelect;
				}
				if (shuffleOnApply && typeof cfg.shuffleOnApply === "boolean") {
					shuffleOnApply.checked = cfg.shuffleOnApply;
				}
				if (soundEnabled && typeof cfg.soundEnabled === "boolean") {
					soundEnabled.checked = cfg.soundEnabled;
				}
				if (durationSelect && typeof cfg.durationMode === "string") {
					wheel.durationMode = cfg.durationMode;
					durationSelect.value = cfg.durationMode;
				}
				if (cfg.items && Array.isArray(cfg.items) && cfg.items.length >= 2) {
					wheel.setItems(cfg.items);
					renderTable();
				}
			}
		} catch (e) {
			// Abaikan error storage.
		}

		// Audio sederhana (tick dan ding) – fallback aman jika audio gagal.
		let tickAudio = null;
		let winAudio = null;
		try {
			if (window.Audio) {
				tickAudio = new Audio();
				winAudio = new Audio();
				// File data-URI kecil bisa diganti dengan file nyata jika ada.
			}
		} catch (e) {}

		function playTick() {
			if (!soundEnabled || !soundEnabled.checked || !tickAudio) return;
			try {
				tickAudio.currentTime = 0;
				tickAudio.play();
			} catch (e) {}
		}

		function playWin() {
			if (!soundEnabled || !soundEnabled.checked || !winAudio) return;
			try {
				winAudio.currentTime = 0;
				winAudio.play();
			} catch (e) {}
		}

		function saveSettings() {
			try {
				if (!window.localStorage) return;
				const data = {
					removeOnSelect: !!(removeOnSelect && removeOnSelect.checked),
					shuffleOnApply: !!(shuffleOnApply && shuffleOnApply.checked),
					soundEnabled: !!(soundEnabled && soundEnabled.checked),
					durationMode: wheel.durationMode,
					items: wheel.items,
				};
				localStorage.setItem("spinwheel-settings", JSON.stringify(data));
			} catch (e) {}
		}

		function applyItemsFromText() {
			updateItemFromTable();
			if (shuffleOnApply && shuffleOnApply.checked) {
				const shuffled = [...wheel.items]
					.map((v) => ({ v, r: Math.random() }))
					.sort((a, b) => a.r - b.r)
					.map((o) => o.v);
				wheel.setItems(shuffled);
				renderTable();
			}
			resultMessage.textContent = "Daftar item diperbarui.";
			if (resultDisplay) {
				resultDisplay.classList.remove("show");
			}
		}

		if (addItemButton) {
			addItemButton.addEventListener("click", addNewItem);
		}

		if (newItemInput) {
			newItemInput.addEventListener("keypress", function(e) {
				if (e.key === "Enter") {
					addNewItem();
				}
			});
		}

		if (clearAllButton) {
			clearAllButton.addEventListener("click", clearAllItems);
		}

		if (applyButton) {
			applyButton.addEventListener("click", function () {
				applyItemsFromText();
				saveSettings();
			});
		}

		if (spinButton) {
			spinButton.addEventListener("click", function () {
				if (wheel.isSpinning) return;
				resultMessage.textContent = "";
				if (resultDisplay) {
					resultDisplay.classList.remove("show");
				}
				spinButton.disabled = true;
				// Set mode durasi dari select.
				if (durationSelect) {
					wheel.durationMode = durationSelect.value || "normal";
				}
				wheel.spin();
			});
		}

		// Preset tombol.
		if (presetsPanel && presetsPanel.length) {
			presetsPanel.forEach(function (btn) {
				btn.addEventListener("click", function () {
					const preset = btn.getAttribute("data-preset");
					let values = [];
					if (preset === "yesno") {
						values = ["Ya", "Tidak"];
					} else if (preset === "numbers") {
						values = [];
						for (let i = 1; i <= 10; i++) values.push(String(i));
					} else if (preset === "teams") {
						values = ["Tim A", "Tim B", "Tim C", "Tim D", "Tim E"];
					}
					if (values.length) {
						wheel.setItems(values);
						renderTable();
						resultMessage.textContent = "Preset diterapkan.";
					}
				});
			});
		}

		// History helper.
		function appendHistory(item, index) {
			if (!historyList) return;
			const li = document.createElement("li");
			const spanLabel = document.createElement("span");
			spanLabel.textContent = item;
			li.appendChild(spanLabel);
			historyList.insertBefore(li, historyList.firstChild || null);
		}

		if (clearHistoryButton && historyList) {
			clearHistoryButton.addEventListener("click", function () {
				while (historyList.firstChild) {
					historyList.removeChild(historyList.firstChild);
				}
			});
		}

		// Callback ketika spin selesai.
		wheel.onResult = function (item, index) {
			totalSpins++;
			if (spinCounter) {
				spinCounter.textContent = totalSpins;
			}
			
			const text = `${item}`;
			resultMessage.textContent = text;
			
			if (resultDisplay) {
				resultDisplay.classList.add("show");
			}
			
			launchConfetti();
			appendHistory(item, index);
			playWin();

			if (popup && popupText) {
				popupText.textContent = `🎉 ${text}`;
				popup.setAttribute("aria-hidden", "false");
				popup.classList.add("visible");
			}

			if (spinButton) {
				spinButton.disabled = false;
			}

			// Hapus item terpilih jika opsi aktif.
			if (removeOnSelect && removeOnSelect.checked) {
				const currentItems = [...wheel.items];
				if (index >= 0 && index < currentItems.length) {
					currentItems.splice(index, 1);
					wheel.setItems(currentItems);
					renderTable();
					if (itemCounter) {
						itemCounter.textContent = wheel.items.length;
					}
				}
			}
		};

		// Tutup popup.
		function closePopup() {
			if (popup) {
				popup.classList.remove("visible");
				popup.setAttribute("aria-hidden", "true");
			}
		}

		if (popupClose) {
			popupClose.addEventListener("click", closePopup);
		}

		if (popup) {
			popup.addEventListener("click", function (e) {
				if (e.target === popup) {
					closePopup();
				}
			});
		}
	}

	if (document.readyState === "loading") {
		document.addEventListener("DOMContentLoaded", initDemo);
	} else {
		initDemo();
	}
})();

