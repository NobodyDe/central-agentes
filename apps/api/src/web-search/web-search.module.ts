import { Module } from "@nestjs/common";
import { SEARCH_BACKEND } from "./search-backend.js";
import { TavilyBackend } from "./tavily.backend.js";
import { WebSearchService } from "./web-search.service.js";

@Module({
  providers: [
    {
      provide: SEARCH_BACKEND,
      useFactory: () => {
        const key = process.env.TAVILY_API_KEY;
        return key ? new TavilyBackend(key) : null;
      },
    },
    WebSearchService,
  ],
  exports: [WebSearchService],
})
export class WebSearchModule {}
