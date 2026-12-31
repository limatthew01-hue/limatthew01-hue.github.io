// Links, native disclosures and the full gallery work without JavaScript.
const year = document.getElementById("year");
if (year)
    year.textContent = String(new Date().getFullYear());
const menu = document.querySelector(".section-menu");
const links = Array.from(document.querySelectorAll("[data-section]"));
function markCurrent(id) {
    for (const link of links) {
        if (link.dataset.section === id)
            link.setAttribute("aria-current", "location");
        else
            link.removeAttribute("aria-current");
    }
}
if (menu) {
    menu.addEventListener("click", event => {
        if (event.target instanceof Element && event.target.closest("a"))
            menu.open = false;
    });
    menu.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            menu.open = false;
            menu.querySelector("summary")?.focus();
        }
    });
}
if (document.getElementById("about") && "IntersectionObserver" in window) {
    const observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
            if (entry.isIntersecting)
                markCurrent(entry.target.id);
        }
    }, { rootMargin: "-10% 0px -55% 0px" });
    for (const link of links) {
        const section = document.getElementById(link.hash.slice(1));
        if (section)
            observer.observe(section);
    }
}
const filterGroup = document.querySelector("[data-filters]");
if (filterGroup) {
    const buttons = filterGroup.querySelectorAll("button");
    const gallery = document.querySelectorAll("#project-gallery > article");
    const count = document.getElementById("project-count");
    function filter(selection) {
        let visible = 0;
        for (const button of buttons) {
            button.setAttribute("aria-pressed", String(button.dataset.filter === selection));
        }
        for (const card of gallery) {
            const categories = card.dataset.categories?.split(" ") ?? [];
            card.hidden = selection !== "all" && !categories.includes(selection);
            if (!card.hidden)
                visible++;
        }
        if (count)
            count.textContent = `${visible} ${visible === 1 ? "project" : "projects"}`;
    }
    for (const button of buttons) {
        button.addEventListener("click", () => filter(button.dataset.filter ?? "all"));
    }
    filterGroup.hidden = false;
    // A bookmark to a filtered-out card should still reveal the requested project.
    window.addEventListener("hashchange", () => {
        const target = document.getElementById(location.hash.slice(1));
        if (target?.hidden && target.matches("#project-gallery > article")) {
            filter("all");
            target.scrollIntoView();
        }
    });
}
// Type the introduction continuously while it's on screen. Keep the full
// text available for screen readers and for people who prefer less motion.
const sample = document.querySelector("[data-typing-sample]");
const code = sample?.querySelector("code");
if (sample && code?.textContent.trim()) {
    const holdMs = 2000;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const accessible = document.createElement("span");
    accessible.className = "sr-only";
    accessible.textContent = code.textContent;
    sample.append(accessible);
    code.setAttribute("aria-hidden", "true");

    // Split text once. Invisible letters occupy their normal space, so the
    // rest of the page stays in place as each line appears and repeats.
    const walker = document.createTreeWalker(code, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode())
        nodes.push(walker.currentNode);
    const letters = [];
    const schedule = [];
    let duration = 0;
    for (const node of nodes) {
        const fragment = document.createDocumentFragment();
        for (const letter of node.data) {
            const span = document.createElement("span");
            span.textContent = letter;
            duration += letter === "\n" ? 120
                : letter === " " ? 5 : 16 + ((letters.length * 7) % 13);
            letters.push(span);
            schedule.push(duration);
            fragment.append(span);
        }
        node.replaceWith(fragment);
    }

    let frame = 0;
    let timer = 0;
    let visible = false;
    let reading = false;
    const canPlay = () => visible && !reading && !motion.matches && !document.hidden;

    function play() {
        cancelAnimationFrame(frame);
        window.clearTimeout(timer);
        if (!canPlay()) {
            for (const letter of letters)
                letter.className = "";
            sample.dataset.typingState = "complete";
            return;
        }
        for (const letter of letters)
            letter.className = "typing-pending";
        sample.dataset.typingState = "typing";
        let position = 0;
        const started = performance.now();
        function tick(now) {
            while (position < letters.length && schedule[position] <= now - started)
                letters[position++].className = "";
            if (position === letters.length) {
                sample.dataset.typingState = "complete";
                timer = window.setTimeout(play, holdMs);
                return;
            }
            letters[position].className = "typing-pending typing-cursor";
            frame = requestAnimationFrame(tick);
        }
        tick(started);
    }

    // A pointer resting on the sample, including after a tap, must not pause it.
    sample.addEventListener("focus", () => {
        if (sample.matches(":focus-visible")) {
            reading = true;
            play();
        }
    });
    sample.addEventListener("blur", () => {
        if (reading) {
            reading = false;
            play();
        }
    });
    motion.addEventListener("change", play);
    document.addEventListener("visibilitychange", play);
    if ("IntersectionObserver" in window) {
        const observer = new IntersectionObserver(entries => {
            const entry = entries[entries.length - 1];
            const next = entry.isIntersecting && entry.intersectionRatio >= 0.1;
            if (next !== visible) {
                visible = next;
                play();
            }
        }, { threshold: 0.1 });
        observer.observe(sample);
    } else {
        visible = true;
        play();
    }
}
// Only expose interactive controls when the underlying recorded results are available.
for (const figure of document.querySelectorAll(".data-view")) {
    const picker = figure.querySelector("select");
    const controls = figure.querySelector(".case-selector");
    const panels = figure.querySelectorAll("[data-series]");
    if (!picker || !controls || !panels.length)
        continue;
    const show = () => {
        for (const panel of panels)
            panel.hidden = panel.dataset.series !== picker.value;
    };
    picker.addEventListener("change", show);
    controls.hidden = false;
    show();
}
const trace = document.querySelector("[data-trace]");
if (trace) {
    const slider = trace.querySelector("input");
    const output = trace.querySelector("output");
    const marker = trace.querySelector("[data-trace-cursor]");
    const samples = JSON.parse(trace.dataset.trace);
    if (slider && output && marker && samples.length) {
        const circles = marker.querySelectorAll("circle");
        const update = () => {
            const data = samples[slider.valueAsNumber];
            if (!data)
                return;
            marker.setAttribute("transform", `translate(${data.x},0)`);
            circles[0].setAttribute("cy", data.y);
            circles[1].setAttribute("cy", data.dutyY);
            output.value = data.text;
            slider.setAttribute("aria-valuetext", data.text);
        };
        slider.addEventListener("input", update);
        update();
        marker.removeAttribute("hidden");
        trace.querySelector(".sample-control")?.removeAttribute("hidden");
    }
}
