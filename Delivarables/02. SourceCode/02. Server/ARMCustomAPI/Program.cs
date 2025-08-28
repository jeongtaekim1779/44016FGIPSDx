
using ARMCustomAPI.Data;
using ARMCustomAPI.Models;
using ARMCustomAPI.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.Builder;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Serilog;
using ARMCustomAPI.Services._5D;
using Serilog.Events;

namespace ARMCustomAPI
{
    public class Program
    {
        public static void Main(string[] args)
        {
            var builder = WebApplication.CreateBuilder(args);

            // Serilog
            Log.Logger = new LoggerConfiguration()
                                .WriteTo.Console()
                                .MinimumLevel.Information()
                                .MinimumLevel.Override("Microsoft", LogEventLevel.Information)
                                .MinimumLevel.Override("Microsoft.EntityFrameworkCore", LogEventLevel.Warning)
                                .WriteTo.File("logs/app_log_.txt", rollingInterval: RollingInterval.Day)
                                .CreateLogger();
            builder.Host.UseSerilog();
            // End of Serilog

            // Add services to the container.
            // token validator start
            var environment = builder.Environment.EnvironmentName;

            // JWT 인증 추가 (프로덕션 환경에서만 활성화)
            var jwtSettings = builder.Configuration.GetSection("JwtSettings");
            if (environment != "Development") // 디버깅 환경이 아니면
            {
                builder.Services.AddAuthentication("Bearer").AddJwtBearer("Bearer", options =>
                {
                    options.Authority = jwtSettings["Authority"];
                    options.Audience = jwtSettings["Audience"];
                    options.RequireHttpsMetadata = false;

                    options.TokenValidationParameters = new Microsoft.IdentityModel.Tokens.TokenValidationParameters
                    {
                        ValidateIssuer = true,
                        ValidateAudience = true,
                        ValidateLifetime = true,
                        ClockSkew = TimeSpan.Zero,
                        ValidIssuer = jwtSettings["Authority"],
                        ValidAudience = jwtSettings["Audience"]
                    };
                });
            }

            builder.Services.AddAuthorization();
            // token validator end

            builder.Services.AddDbContext<ApplicationDbContext>(options =>
            {
                //options.UseSqlServer(builder.Configuration.GetConnectionString("DefaultConnection") + ";TrustServerCertificate=True");
                options.UseSqlServer(
                    builder.Configuration.GetConnectionString("DefaultConnection") + ";TrustServerCertificate=True",
                    sqlOptions =>
                    {
                        sqlOptions.CommandTimeout(300);
                    }
                );
                options.EnableSensitiveDataLogging(false);
                options.EnableDetailedErrors(false);
            });

            // 서비스 주입            
            builder.Services.AddScoped<ConsistencyDataService>();   
            builder.Services.AddScoped<CompletenessDataService>();   
            builder.Services.AddScoped<AadService>();
            builder.Services.AddScoped<PbiEmbedService>();
            builder.Services.AddScoped<SDxWebAPIService>();
            builder.Services.AddScoped<P6ActivityDataService>();

            #region 5D
            builder.Services.AddScoped<Civil5DDataService>();
            builder.Services.AddScoped<Mechanical5DDataService>();
            builder.Services.AddScoped<Piping5DDataService>();
            builder.Services.AddScoped<SteelStructure5DDataService>();
            builder.Services.AddScoped<TagDataService>();
            #endregion 5D

            builder.Services.AddControllers().AddJsonOptions(options =>
            {
                options.JsonSerializerOptions.PropertyNamingPolicy = null;
            });
            builder.Services.Configure<AzureAd>(builder.Configuration.GetSection("AzureAd"));
            builder.Services.Configure<PowerBI>(builder.Configuration.GetSection("PowerBI"));
            // Learn more about configuring Swagger/OpenAPI at https://aka.ms/aspnetcore/swashbuckle
            builder.Services.AddEndpointsApiExplorer();
            builder.Services.AddSwaggerGen();

            var app = builder.Build();

            // token validator start
            // 개발 환경에서는 토큰 검증 비활성화
            if (environment == "Development")
            {
                app.Use(async (context, next) =>
                {
                    // 토큰 검증 없이 디버깅 시 통과
                    context.User = new System.Security.Claims.ClaimsPrincipal();
                    await next();
                });
            }
            else
            {
                // 프로덕션 환경에서는 JWT 검증 미들웨어 활성화
                app.UseAuthentication();
                app.UseAuthorization();
            }
            // 엔드포인트 등록
            app.MapGet("/secure-data", (HttpContext httpContext) =>
            {
                if (!httpContext.User.Identity?.IsAuthenticated ?? false)
                {
                    return Results.Unauthorized();
                }

                return Results.Ok("This is secure data!");
            });
            // token validator end

            // Configure the HTTP request pipeline.
            if (app.Environment.IsDevelopment())
            {
                app.UseSwagger();
                app.UseSwaggerUI();
            }

            app.UseHttpsRedirection();
            app.MapControllers();
            app.Run();
        }
    }
}
