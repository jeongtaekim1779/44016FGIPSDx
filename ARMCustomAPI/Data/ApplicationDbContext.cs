using ARMCustomAPI.Data;
using ARMCustomAPI.Models;
using Microsoft.EntityFrameworkCore;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace ARMCustomAPI.Data
{
    public class ApplicationDbContext : DbContext
    {
        public ApplicationDbContext(DbContextOptions<ApplicationDbContext> options) : base(options)
        {
        }

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            modelBuilder.Entity<ConsistencyTagDocRel>().HasNoKey();
            modelBuilder.Entity<FGIP_TAG_CONSISTENCY_SUMMARY>().HasKey(e => new { e.SUMMARY_DATE, e.CONFIG, e.DISCIPLINE });
            modelBuilder.Entity<FGIP_TAG_COMPLETENESS_SUMMARY>().HasKey(e => new { e.SUMMARY_DATE, e.CONFIG, e.DISCIPLINE, e.TAGCLASS });
        }

        public DbSet<FGIP_TAG_CONSISTENCY_DETAILS> FGIP_TAG_CONSISTENCY_DETAILS { get; set; }
        public DbSet<FGIP_TAG_CONSISTENCY_SUMMARY> FGIP_TAG_CONSISTENCY_SUMMARY { get; set; }
        public DbSet<FGIP_TAG_COMPLETENESS_DETAILS> FGIP_TAG_COMPLETENESS_DETAILS { get; set; }
        public DbSet<FGIP_TAG_COMPLETENESS_SUMMARY> FGIP_TAG_COMPLETENESS_SUMMARY { get; set; }
        public DbSet<ConsistencyTagDocRel> ConsistencyTagDocRel { get; set; }
    }
}
