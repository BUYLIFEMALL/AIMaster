export type PostStatus = "draft" | "scheduled" | "publishing" | "published" | "failed";
export type ApiKeyProvider =
  | "openai"
  | "gemini"
  | "anthropic"
  | "replicate"
  | "coupang_access_key"
  | "coupang_secret_key"
  | "aliexpress_app_key"
  | "aliexpress_app_secret"
  | "aliexpress_tracking_id"
  | "toss_access_key"
  | "toss_secret_key"
  | "toss_publisher_id"
  | "threads_app_id"
  | "threads_app_secret"
  | "naver_client_id"
  | "naver_client_secret"
  | "cronjob_org_api_key"
  | "perplexity";
export type TopicSourceType = "http" | "rss" | "perplexity";
export type TopicCandidateStatus = "collected" | "used";
export type AffiliatePlatform = "coupang" | "aliexpress" | "naver" | "toss";
export type AffiliateInputMode = "url" | "manual";

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export interface Database {
  public: {
    Tables: {
      // 2026-12-06 게시글 주제 수집(쓰레드 포스팅과 함께 쓰는 표)
      threads_candidates: {
        Row: {
          id: string;
          user_id: string;
          source_type: TopicSourceType;
          source_input: string;
          title: string;
          content: string;
          keywords: string[];
          status: TopicCandidateStatus;
          category_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          source_type: TopicSourceType;
          source_input: string;
          title: string;
          content: string;
          keywords?: string[];
          status?: TopicCandidateStatus;
          category_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          source_type?: TopicSourceType;
          source_input?: string;
          title?: string;
          content?: string;
          keywords?: string[];
          status?: TopicCandidateStatus;
          category_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      threads_categories: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          color: string | null;
          sort_order: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          color?: string | null;
          sort_order?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          color?: string | null;
          sort_order?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      newsblur_accounts: {
        Row: {
          id: string;
          user_id: string;
          username: string;
          password: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          username: string;
          password: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          username?: string;
          password?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      tap_posts: {
        Row: {
          id: string;
          user_id: string;
          product_id: string | null;
          content: string;
          image_url: string | null;
          video_url: string | null;
          status: PostStatus;
          scheduled_at: string | null;
          published_at: string | null;
          threads_post_id: string | null;
          threads_permalink: string | null;
          error_message: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          product_id?: string | null;
          content: string;
          image_url?: string | null;
          video_url?: string | null;
          status?: PostStatus;
          scheduled_at?: string | null;
          published_at?: string | null;
          threads_post_id?: string | null;
          threads_permalink?: string | null;
          error_message?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          product_id?: string | null;
          content?: string;
          image_url?: string | null;
          video_url?: string | null;
          status?: PostStatus;
          scheduled_at?: string | null;
          published_at?: string | null;
          threads_post_id?: string | null;
          threads_permalink?: string | null;
          error_message?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      tap_accounts: {
        Row: {
          id: string;
          user_id: string;
          threads_user_id: string;
          username: string | null;
          access_token: string;
          token_expires_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          threads_user_id: string;
          username?: string | null;
          access_token: string;
          token_expires_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          threads_user_id?: string;
          username?: string | null;
          access_token?: string;
          token_expires_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      affiliate_products: {
        Row: {
          id: string;
          user_id: string;
          platform: AffiliatePlatform;
          product_name: string;
          product_url: string | null;
          affiliate_url: string;
          price: number | null;
          image_url: string | null;
          input_mode: AffiliateInputMode;
          description: string | null;
          key_selling_points: string[] | null;
          detail_page_id: string | null;
          source_key: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          platform: AffiliatePlatform;
          product_name: string;
          product_url?: string | null;
          affiliate_url: string;
          price?: number | null;
          image_url?: string | null;
          input_mode?: AffiliateInputMode;
          description?: string | null;
          key_selling_points?: string[] | null;
          detail_page_id?: string | null;
          source_key?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          platform?: AffiliatePlatform;
          product_name?: string;
          product_url?: string | null;
          affiliate_url?: string;
          price?: number | null;
          image_url?: string | null;
          input_mode?: AffiliateInputMode;
          description?: string | null;
          key_selling_points?: string[] | null;
          detail_page_id?: string | null;
          source_key?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      user_api_keys: {
        Row: {
          id: string;
          user_id: string;
          provider: ApiKeyProvider;
          api_key: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          provider: ApiKeyProvider;
          api_key: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          provider?: ApiKeyProvider;
          api_key?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      // 2026-11-16 threads-auto 이식 2단계 — 네이버 브랜드커넥트 수집 대기열(30일 정리)
      tap_collect_queue: {
        Row: {
          id: string;
          user_id: string;
          affiliate_url: string;
          status: "pending" | "ready" | "needs_review" | "registered";
          connect_kind: "SHOPPING" | "TRAVEL" | null;
          final_url: string | null;
          product_name: string | null;
          image_urls: Json;
          reviews: Json;
          facts: Json;
          error: string | null;
          product_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          affiliate_url: string;
          status?: "pending" | "ready" | "needs_review" | "registered";
          connect_kind?: "SHOPPING" | "TRAVEL" | null;
          final_url?: string | null;
          product_name?: string | null;
          image_urls?: Json;
          reviews?: Json;
          facts?: Json;
          error?: string | null;
          product_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          status?: "pending" | "ready" | "needs_review" | "registered";
          connect_kind?: "SHOPPING" | "TRAVEL" | null;
          final_url?: string | null;
          product_name?: string | null;
          image_urls?: Json;
          reviews?: Json;
          facts?: Json;
          error?: string | null;
          product_id?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      naver_trend_cache: {
        Row: {
          id: string;
          cache_key: string;
          period_months: number;
          time_unit: string;
          groups: Json;
          results: Json;
          fetched_at: string;
        };
        Insert: {
          id?: string;
          cache_key: string;
          period_months: number;
          time_unit: string;
          groups: Json;
          results: Json;
          fetched_at?: string;
        };
        Update: {
          id?: string;
          cache_key?: string;
          period_months?: number;
          time_unit?: string;
          groups?: Json;
          results?: Json;
          fetched_at?: string;
        };
        Relationships: [];
      };
      naver_search_cache: {
        Row: {
          id: string;
          cache_key: string;
          search_type: string;
          query: string;
          items: Json;
          fetched_at: string;
        };
        Insert: {
          id?: string;
          cache_key: string;
          search_type: string;
          query: string;
          items: Json;
          fetched_at?: string;
        };
        Update: {
          id?: string;
          cache_key?: string;
          search_type?: string;
          query?: string;
          items?: Json;
          fetched_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      // 20261117100000 — 네이버 수집 대기열 등록(항목마다 선점·상품 넣기·번호 기록을 한 트랜잭션으로, TAP-20261117-02)
      tap_register_collected: {
        Args: { p_items: { id: string; final_url: string }[] };
        Returns: { inserted: number; skipped: number; failed: number };
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
