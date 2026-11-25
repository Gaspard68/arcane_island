<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// 2.73 : on peut envoyer (ou retirer) de l'argent avec des centimes, ex. 12,50 $
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('admin_gifts', function (Blueprint $table) {
            $table->decimal('gold', 20, 2)->default(0)->change();
        });
        Schema::table('guest_gifts', function (Blueprint $table) {
            $table->decimal('gold', 20, 2)->default(0)->change();
        });
    }

    public function down(): void
    {
        Schema::table('admin_gifts', function (Blueprint $table) {
            $table->unsignedBigInteger('gold')->default(0)->change();
        });
        Schema::table('guest_gifts', function (Blueprint $table) {
            $table->unsignedBigInteger('gold')->default(0)->change();
        });
    }
};
