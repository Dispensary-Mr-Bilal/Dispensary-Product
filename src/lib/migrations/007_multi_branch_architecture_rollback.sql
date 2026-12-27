-- Rollback for Migration 007 (removes multi-branch transfer tables & added branch columns cleanly)
DROP TABLE IF EXISTS stock_transfer_items;
DROP TABLE IF EXISTS stock_transfers;
DROP TABLE IF EXISTS user_branch_access;
