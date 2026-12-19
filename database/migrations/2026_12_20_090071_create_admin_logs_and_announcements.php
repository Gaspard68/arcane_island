<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** 2.191 : journal des actions admin (lu par les rois) et annonces à tous les joueurs. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('admin_logs', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('actor_id')->nullable();
            $table->string('actor', 32);
            $table->string('action', 40);
            $table->string('target', 40)->nullable();
            $table->text('details')->nullable();
            $table->timestamp('created_at')->nullable();
            $table->index('created_at');
        });
        Schema::create('announcements', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('user_id')->nullable();
            $table->string('pseudo', 32);
            $table->string('sender', 10); // jeu ou admins
            $table->string('text', 200);
            $table->timestamp('expires_at');
            $table->timestamps();
            $table->index('expires_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('announcements');
        Schema::dropIfExists('admin_logs');
    }
};
