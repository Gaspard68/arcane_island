<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Administration du jeu : joueurs admins et bannissements (temporaires ou définitifs).
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->boolean('is_admin')->default(false);
            $table->timestamp('banned_until')->nullable();
            $table->string('ban_reason', 200)->nullable();
            $table->string('banned_by', 32)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['is_admin', 'banned_until', 'ban_reason', 'banned_by']);
        });
    }
};
