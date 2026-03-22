/*
  # School Incident Reporting System Database Schema

  ## Overview
  This migration creates a comprehensive database schema for the school incident reporting system
  with proper security, authentication, and data integrity.

  ## New Tables
  
  ### 1. `profiles`
  User profile information linked to auth.users
  - `id` (uuid, primary key) - References auth.users
  - `name` (text) - User's display name
  - `role` (text) - User role: 'student', 'teacher', 'admin'
  - `created_at` (timestamptz) - Account creation timestamp
  - `updated_at` (timestamptz) - Last update timestamp
  
  ### 2. `problems`
  Incident reports submitted by users
  - `id` (uuid, primary key) - Unique identifier
  - `title` (text) - Problem title
  - `description` (text) - Detailed description
  - `category` (text) - Problem category
  - `location` (text) - Where the incident occurred
  - `status` (text) - Current status: 'pending', 'in-progress', 'solved'
  - `reporter_id` (uuid) - User who reported (references profiles)
  - `created_at` (timestamptz) - Report creation time
  - `updated_at` (timestamptz) - Last update time
  
  ### 3. `comments`
  Comments on problem reports
  - `id` (uuid, primary key) - Unique identifier
  - `problem_id` (uuid) - References problems table
  - `user_id` (uuid) - Comment author (references profiles)
  - `content` (text) - Comment text
  - `created_at` (timestamptz) - Comment creation time

  ## Security
  - Enable RLS on all tables
  - Profiles: Users can read all profiles, update only their own
  - Problems: Users can read all, create new, update their own
  - Comments: Users can read all, create new, delete their own
  
  ## Indexes
  - Index on problems.category for filtering
  - Index on problems.status for filtering
  - Index on comments.problem_id for efficient lookups
*/

-- Create profiles table
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  role text DEFAULT 'student' CHECK (role IN ('student', 'teacher', 'admin')),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create problems table
CREATE TABLE IF NOT EXISTS problems (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text NOT NULL,
  category text NOT NULL CHECK (category IN ('التنمر', 'الغش', 'الطعام', 'المرافق', 'المعلمين', 'السياسات', 'أخرى')),
  location text NOT NULL,
  status text DEFAULT 'pending' CHECK (status IN ('pending', 'in-progress', 'solved')),
  reporter_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create comments table
CREATE TABLE IF NOT EXISTS comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  problem_id uuid REFERENCES problems(id) ON DELETE CASCADE NOT NULL,
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  content text NOT NULL,
  created_at timestamptz DEFAULT now()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_problems_category ON problems(category);
CREATE INDEX IF NOT EXISTS idx_problems_status ON problems(status);
CREATE INDEX IF NOT EXISTS idx_problems_created_at ON problems(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_comments_problem_id ON comments(problem_id);

-- Enable Row Level Security
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE problems ENABLE ROW LEVEL SECURITY;
ALTER TABLE comments ENABLE ROW LEVEL SECURITY;

-- Profiles policies
CREATE POLICY "Users can view all profiles"
  ON profiles FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can insert own profile"
  ON profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

-- Problems policies
CREATE POLICY "Anyone can view all problems"
  ON problems FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can create problems"
  ON problems FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = reporter_id);

CREATE POLICY "Users can update own problems"
  ON problems FOR UPDATE
  TO authenticated
  USING (auth.uid() = reporter_id)
  WITH CHECK (auth.uid() = reporter_id);

CREATE POLICY "Users can delete own problems"
  ON problems FOR DELETE
  TO authenticated
  USING (auth.uid() = reporter_id);

-- Comments policies
CREATE POLICY "Anyone can view comments"
  ON comments FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can create comments"
  ON comments FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own comments"
  ON comments FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Function to automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create triggers for updated_at
CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_problems_updated_at
  BEFORE UPDATE ON problems
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
