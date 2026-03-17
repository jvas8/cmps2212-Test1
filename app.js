class SearchComponent {

  constructor(input, results, template){

    this.input = input;
    this.results = results;
    this.template = template;

    this.cache = new Map();
    this.timer = null;
    this.controller = null;
    this.API_KEY = window.APP_CONFIG?.API_KEY || "YOUR_API_KEY_HERE";

    this.init();
  }

  init(){

    this.input.addEventListener("input", (e)=>{

      const query = e.target.value.trim();

      clearTimeout(this.timer);

      this.timer = setTimeout(()=>{
        this.search(query);
      },300);

    });

  }

  async search(query){

    if(query === ""){
      this.results.textContent = "";
      return;
    }

    if(this.cache.has(query)){
      this.renderResults(this.cache.get(query),query);
      return;
    }

    if(this.controller){
      this.controller.abort();
    }

    this.controller = new AbortController();

    document
      .getElementById("app")
      .setAttribute("data-loading","true");

    try{

      const response = await fetch(
        `https://api.themoviedb.org/3/search/movie?api_key=${this.API_KEY}&query=${encodeURIComponent(query)}`,
        {signal:this.controller.signal}
      );

      const data = await response.json();
      const results = data.results || [];

      this.cache.set(query,results);

      this.renderResults(results,query);

    }
    catch(err){

      if(err.name === "AbortError"){
        return;
      }

      console.error(err);

      this.results.textContent = "Failed to load results.";

    }
    finally{

      document
        .getElementById("app")
        .setAttribute("data-loading","false");

    }

  }

  renderResults(results,query){

    this.results.textContent = "";

    if(results.length === 0){

      const li = document.createElement("li");
      li.textContent = "No results found.";

      this.results.appendChild(li);

      return;
    }

    const frag = new DocumentFragment();

    results.forEach(movie=>{

      const clone =
        this.template.content.cloneNode(true);

      const title =
        clone.querySelector(".title");

      title.appendChild(
        this.buildHighlightedTitle(
          movie.title,
          query
        )
      );

      frag.appendChild(clone);

    });

    this.results.appendChild(frag);

  }

  buildHighlightedTitle(title,query){

    const container =
      document.createElement("span");

    const idx =
      title.toLowerCase()
      .indexOf(query.toLowerCase());

    if(idx === -1){
      container.textContent = title;
      return container;
    }

    const before =
      document.createTextNode(
        title.slice(0,idx)
      );

    const match =
      document.createElement("span");

    match.className = "highlight";

    match.textContent =
      title.slice(idx,idx+query.length);

    const after =
      document.createTextNode(
        title.slice(idx+query.length)
      );

    container.appendChild(before);
    container.appendChild(match);
    container.appendChild(after);

    return container;

  }

}


const input =
  document.getElementById("searchInput");

const results =
  document.getElementById("results");

const template =
  document.getElementById("movie-template");


new SearchComponent(
  input,
  results,
  template
);